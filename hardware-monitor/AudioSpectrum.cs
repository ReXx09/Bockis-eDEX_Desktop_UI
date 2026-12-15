using System.Numerics;
using NAudio.CoreAudioApi;
using NAudio.Wave;

// Only a requested source is opened. Keep the latest FFT window in memory;
// the IPC response contains band levels, never raw samples.
internal sealed class AudioSpectrum : IDisposable
{
    private const int Size = 4096;
    private readonly WasapiCapture capture;
    private readonly float[] samples = new float[Size];
    private readonly Complex[] fft = new Complex[Size];
    private readonly int rate;
    private int cursor, count;
    private long lastData;
    private volatile bool stopped;
    private static readonly double[] Window = Enumerable.Range(0, Size)
        .Select(i => 0.5 - 0.5 * Math.Cos(2 * Math.PI * i / Size)).ToArray();

    internal AudioSpectrum(MMDevice source, bool input = false)
    {
        capture = input ? new WasapiCapture(source, false, 40) : new WasapiLoopbackCapture(source);
        try
        {
            var format = capture.WaveFormat;
            rate = format.SampleRate;
            var bytes = format.BitsPerSample / 8;
            var stride = format.BlockAlign;
            var floating = format.Encoding == WaveFormatEncoding.IeeeFloat ||
                format is WaveFormatExtensible ext && ext.SubFormat == new Guid("00000003-0000-0010-8000-00aa00389b71");
            if (stride <= 0 || bytes is < 2 or > 4 || (floating && bytes != 4))
                throw new NotSupportedException("Unsupported loopback format");
            capture.DataAvailable += (_, data) => {
                if (data.BytesRecorded < stride) return;
                var buffer = data.Buffer;
                // Select the strongest channel in each packet. Summing channels
                // would cancel opposite-phase stereo and dilute surround audio.
                var channel = 0;
                double strongest = -1;
                for (int c = 0; c < format.Channels; c++)
                {
                    double power = 0;
                    for (int i = 0; i + stride <= data.BytesRecorded; i += stride)
                    {
                        var value = Decode(buffer, i + c * bytes, bytes, floating);
                        power += value * value;
                    }
                    if (power > strongest) { strongest = power; channel = c; }
                }
                lock (samples)
                {
                    var now = Environment.TickCount64;
                    if (now - lastData > 350) count = 0;
                    lastData = now;
                    for (int i = 0; i + stride <= data.BytesRecorded; i += stride)
                    {
                        samples[cursor] = Decode(buffer, i + channel * bytes, bytes, floating);
                        cursor = (cursor + 1) % Size;
                        count = Math.Min(Size, count + 1);
                    }
                }
            };
            capture.RecordingStopped += (_, _) => stopped = true;
            capture.StartRecording();
        }
        catch { capture.Dispose(); throw; }
    }

    private static float Decode(byte[] b, int i, int bytes, bool floating)
    {
        if (floating)
        {
            var value = BitConverter.ToSingle(b, i);
            return float.IsFinite(value) ? value : 0;
        }
        return bytes switch {
            2 => BitConverter.ToInt16(b, i) / 32768f,
            3 => ((b[i] << 8) | (b[i+1] << 16) | (b[i+2] << 24)) / 2147483648f,
            _ => BitConverter.ToInt32(b, i) / 2147483648f
        };
    }

    internal float[] Bands()
    {
        if (stopped) throw new InvalidOperationException("Loopback stopped");
        lock (samples)
        {
            if (count < 256 || Environment.TickCount64 - lastData > 350) return new float[24];
            for (int i = 0; i < Size; i++)
                fft[i] = i < Size - count ? Complex.Zero : new Complex(samples[(cursor + i) % Size] * Window[i], 0);
        }
        return Analyze(fft, rate);
    }

    internal static float[] Analyze(Complex[] fft, int sampleRate)
    {
        Transform(fft);
        var bands = new float[24];
        var maxHz = Math.Min(18000, sampleRate / 2.0);
        var scale = bands.Length / Math.Log(maxHz / 30);
        for (int bin = 1; bin < fft.Length / 2; bin++)
        {
            double hz = bin * (double)sampleRate / fft.Length;
            if (hz < 30 || hz >= maxHz) continue;
            int index = Math.Clamp((int)(Math.Log(hz / 30) * scale), 0, bands.Length - 1);
            // Hann window coherent gain is 0.5. Map -78 .. 0 dBFS onto the bars.
            double amplitude = 4 * fft[bin].Magnitude / fft.Length;
            var value = (float)Math.Clamp(1 + 20 * Math.Log10(Math.Max(amplitude, 1e-8)) / 78, 0, 1);
            bands[index] = Math.Max(bands[index], value);
        }
        return bands;
    }

    private static void Transform(Complex[] values)
    {
        int n = values.Length;
        for (int i = 1, j = 0; i < n; i++)
        {
            int bit = n >> 1;
            while ((j & bit) != 0) { j ^= bit; bit >>= 1; }
            j ^= bit;
            if (i < j) (values[i], values[j]) = (values[j], values[i]);
        }
        for (int length = 2; length <= n; length <<= 1)
        {
            var rotation = Complex.FromPolarCoordinates(1, -2 * Math.PI / length);
            for (int offset = 0; offset < n; offset += length)
            {
                var factor = Complex.One;
                for (int i = 0; i < length / 2; i++)
                {
                    var even = values[offset + i];
                    var odd = factor * values[offset + i + length / 2];
                    values[offset + i] = even + odd;
                    values[offset + i + length / 2] = even - odd;
                    factor *= rotation;
                }
            }
        }
    }

    internal static float[] Read()
    {
        using var devices = new MMDeviceEnumerator();
        using var device = devices.GetDefaultAudioEndpoint(DataFlow.Render, Role.Multimedia);
        using var reader = new AudioSpectrum(device);
        Thread.Sleep(210);
        return reader.Bands();
    }

    public void Dispose()
    {
        capture.StopRecording();
        capture.Dispose();
    }
}
