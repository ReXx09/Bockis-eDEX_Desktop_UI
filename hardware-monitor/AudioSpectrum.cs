using System.Numerics;
using NAudio.Wave;

internal static class AudioSpectrum
{
    internal static float[] Read(int durationMs = 120)
    {
        using var capture = new WasapiLoopbackCapture();
        var samples = new List<float>();
        var gate = new object();
        capture.DataAvailable += (_, args) =>
        {
            var bytesPerSample = Math.Max(1, capture.WaveFormat.BitsPerSample / 8);
            var channels = Math.Max(1, capture.WaveFormat.Channels);
            for (var offset = 0; offset + bytesPerSample * channels <= args.BytesRecorded; offset += bytesPerSample * channels)
            {
                var total = 0f;
                for (var channel = 0; channel < channels; channel++)
                {
                    var position = offset + channel * bytesPerSample;
                    total += bytesPerSample == 4
                        ? BitConverter.ToSingle(args.Buffer, position)
                        : BitConverter.ToInt16(args.Buffer, position) / 32768f;
                }
                lock (gate) samples.Add(total / channels);
            }
        };
        capture.StartRecording();
        Thread.Sleep(Math.Clamp(durationMs, 40, 250));
        capture.StopRecording();

        float[] input;
        lock (gate) input = samples.ToArray();
        var size = 1;
        while (size * 2 <= input.Length && size < 4096) size *= 2;
        if (size < 256) return new float[24];

        var fft = new Complex[size];
        var start = input.Length - size;
        for (var i = 0; i < size; i++)
        {
            var window = 0.5 - 0.5 * Math.Cos(2 * Math.PI * i / (size - 1));
            fft[i] = new Complex(input[start + i] * window, 0);
        }
        Transform(fft);

        var result = new float[24];
        var sampleRate = capture.WaveFormat.SampleRate;
        for (var band = 0; band < result.Length; band++)
        {
            var low = Math.Max(1, (int)(Math.Pow(2, band / 4.0) * 2));
            var high = Math.Min(size / 2 - 1, (int)(Math.Pow(2, (band + 1) / 4.0) * 2));
            var peak = 0d;
            for (var bin = low; bin <= high; bin++) peak = Math.Max(peak, fft[bin].Magnitude / size);
            result[band] = (float)Math.Clamp(Math.Log10(1 + peak * 80) / 2, 0, 1);
        }
        return result;
    }

    private static void Transform(Complex[] values)
    {
        var n = values.Length;
        for (var i = 1; i < n; i++)
        {
            var bit = n >> 1;
            var j = 0;
            while ((j & bit) != 0) { j ^= bit; bit >>= 1; }
            j ^= bit;
            if (i < j) (values[i], values[j]) = (values[j], values[i]);
        }
        for (var length = 2; length <= n; length <<= 1)
        {
            var rotation = Complex.FromPolarCoordinates(1, -2 * Math.PI / length);
            for (var offset = 0; offset < n; offset += length)
            {
                var factor = Complex.One;
                for (var i = 0; i < length / 2; i++)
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
}
