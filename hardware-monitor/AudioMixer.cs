using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Runtime.InteropServices;
using NAudio.CoreAudioApi;
using NAudio.CoreAudioApi.Interfaces;

internal static class AudioMixer
{
    // One JSON line per request and response. Audio never starts hardware sensors.
    internal static int Serve()
    {
        while (Console.ReadLine() is { } line)
        {
            try
            {
                string[]? command = JsonSerializer.Deserialize<string[]>(line);
                if (command is ["--spectrum"])
                {
                    Console.WriteLine(JsonSerializer.Serialize(AudioSpectrum.Read()));
                    continue;
                }
                if (command is ["--mixer"] or ["--mixer", _, _, _])
                {
                    if (Run(command) == 0) continue;
                }
            }
            catch (Exception ex) { Console.Error.WriteLine(ex.Message); }
            Console.WriteLine("null");
        }
        return 0;
    }

    internal static int Run(string[] args)
    {
        try
        {
            using var devices = new MMDeviceEnumerator();
            using var device = devices.GetDefaultAudioEndpoint(DataFlow.Render, Role.Multimedia);
            var sessions = device.AudioSessionManager.Sessions;
            var rows = new List<object>();
            bool applied = args.Length == 1;
            for (int i = 0; i < sessions.Count; ++i)
            {
                using var session = sessions[i];
                if (session.State == AudioSessionState.AudioSessionStateExpired) continue;
                var instance = session.GetSessionInstanceIdentifier;
                if (string.IsNullOrEmpty(instance)) continue;
                var id = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(instance)));
                var control = session.SimpleAudioVolume;
                if (control == null) continue;
                var peak = 0f;
                try { peak = session.AudioMeterInformation.MasterPeakValue; }
                catch (COMException) { }
                if (args.Length == 4 && id == args[1])
                {
                    if (args[2] == "volume" && int.TryParse(args[3], out int level) && level is >= 0 and <= 100)
                        control.Volume = level / 100f;
                    else if (args[2] == "mute" && args[3] is "0" or "1")
                        control.Mute = args[3] == "1";
                    else return 2;
                    applied = true;
                }
                var pid = (int)session.GetProcessID;
                string name = pid == 0 ? "Windows" : $"PID {pid}";
                if (pid > 0)
                {
                    try { using var process = Process.GetProcessById(pid); name = process.ProcessName; }
                    catch (Exception ex) when (ex is ArgumentException or InvalidOperationException or System.ComponentModel.Win32Exception) { }
                }
                rows.Add(new { id, name, pid, volume = (int)Math.Round(control.Volume * 100), mute = control.Mute, peak });
            }
            if (!applied) return 3;
            Console.WriteLine(JsonSerializer.Serialize(rows));
            return 0;
        }
        catch (Exception ex) { Console.Error.WriteLine(ex.Message); return 1; }
    }
}
