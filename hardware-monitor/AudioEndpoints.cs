using NAudio.CoreAudioApi;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;

internal sealed class AudioEndpoints : IDisposable
{
    private const int SessionRefreshIntervalMs = 5000;
    internal static string Key(string value) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));

    internal static List<object> List(DataFlow flow)
    {
        using var devices = new MMDeviceEnumerator();
        using var standard = flow == DataFlow.Render ? devices.GetDefaultAudioEndpoint(flow, Role.Multimedia) : null;
        var list = new List<object>();
        foreach (var device in devices.EnumerateAudioEndPoints(flow, DeviceState.Active))
        {
            using (device)
            {
                try
                {
                    float peak = 0;
                    try { if (flow == DataFlow.Render) peak = device.AudioMeterInformation.MasterPeakValue; }
                    catch (COMException) { }
                    list.Add(new { id = Key(device.ID), name = device.FriendlyName,
                        isDefault = device.ID == standard?.ID, peak = float.IsFinite(peak) ? peak : 0 });
                }
                catch (COMException) { } // Device unplugged during enumeration.
            }
        }
        return list;
    }

    internal static MMDevice Find(MMDeviceEnumerator devices, string? id, DataFlow flow = DataFlow.Render)
    {
        if (id == null) return devices.GetDefaultAudioEndpoint(DataFlow.Render, Role.Multimedia);
        foreach (var device in devices.EnumerateAudioEndPoints(flow, DeviceState.Active))
        {
            if (Key(device.ID) == id) return device;
            device.Dispose();
        }
        throw new InvalidOperationException("Output unavailable");
    }

    private sealed class Meter : IDisposable
    {
        private readonly MMDevice device;
        private readonly MMDevice? input;
        internal readonly string OutputId;
        internal readonly string InputId;
        private readonly AudioSpectrum reader;
        private readonly Dictionary<string,AudioSessionControl> sessions = new();
        private long nextRefresh;
        internal long LastRead;

        internal Meter(string outputId, string inputId)
        {
            OutputId = outputId;
            InputId = inputId;
            using var devices = new MMDeviceEnumerator();
            device = Find(devices, outputId);
            try
            {
                if (inputId.Length != 0) input = Find(devices, inputId, DataFlow.Capture);
                reader = new AudioSpectrum(input ?? device, input != null);
            }
            catch { input?.Dispose(); device.Dispose(); throw; }
        }

        private void Refresh()
        {
            foreach (var old in sessions.Values) old.Dispose();
            sessions.Clear();
            using var devices = new MMDeviceEnumerator();
            using var current = devices.GetDevice(device.ID);
            var active = current.AudioSessionManager.Sessions;
            for (int i = 0; i < active.Count; i++)
            {
                var session = active[i];
                try
                {
                    if (session.GetProcessID != Environment.ProcessId &&
                        !string.IsNullOrEmpty(session.GetSessionInstanceIdentifier) &&
                        sessions.TryAdd(Key(session.GetSessionInstanceIdentifier),session)) continue;
                }
                catch (COMException) { }
                session.Dispose();
            }
        }

        internal object Read()
        {
            LastRead = Environment.TickCount64;
            if (LastRead >= nextRefresh)
            {
                // Rebuilding COM audio-session wrappers is noticeably more
                // expensive than reading the loopback FFT. Keep it out of the
                // spectrum cadence while still discovering new applications.
                nextRefresh = LastRead + SessionRefreshIntervalMs;
                Refresh();
            }
            var peaks = new Dictionary<string, float>();
            foreach (var pair in sessions)
            {
                try
                {
                    var peak = pair.Value.AudioMeterInformation.MasterPeakValue;
                    if (float.IsFinite(peak)) peaks[pair.Key] = peak;
                }
                catch (COMException) { }
            }
            return new { bands = reader.Bands(), peaks };
        }

        public void Dispose()
        {
            foreach (var session in sessions.Values) session.Dispose();
            reader.Dispose();
            input?.Dispose();
            device.Dispose();
        }
    }

    private readonly Dictionary<string,Meter> meters = new();
    private readonly Timer timer;

    internal AudioEndpoints()
    {
        timer = new Timer(_ => Expire(false), null, 300, 300);
    }

    internal object Read(string owner, string outputId, string inputId)
    {
        lock (meters)
        {
            if (meters.TryGetValue(owner, out var current) &&
                (current.OutputId != outputId || current.InputId != inputId)) Release(owner);
            if (!meters.TryGetValue(owner, out var meter))
                meters.Add(owner, meter = new Meter(outputId, inputId));
            try { return meter.Read(); }
            catch { Release(owner); throw; }
        }
    }

    internal void Release(string owner)
    {
        lock (meters)
        {
            if (meters.Remove(owner, out var meter)) meter.Dispose();
        }
    }

    private void Expire(bool all)
    {
        lock (meters)
        {
            foreach (var (id, meter) in meters.ToArray())
            {
                if (!all && Environment.TickCount64 - meter.LastRead < 800) continue;
                meters.Remove(id);
                try { meter.Dispose(); } catch (Exception ex) { Console.Error.WriteLine(ex.Message); }
            }
        }
    }

    public void Dispose() { timer.Dispose(); Expire(true); }
}
