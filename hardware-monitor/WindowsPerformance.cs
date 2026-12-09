using System.Diagnostics;
using System.Globalization;
using System.Net.NetworkInformation;
using System.Runtime.InteropServices;
using System.Runtime.Versioning;
using System.Text.Json.Serialization;

[SupportedOSPlatform("windows")]
internal sealed class WindowsPerformance : IDisposable
{
    private const uint FormatDoubleWithoutCap = 0x8200;
    private IntPtr cpuQuery;
    private IntPtr memoryQuery;
    private IntPtr frequency;
    private IntPtr processorPerformance;
    private IntPtr diskRead;
    private IntPtr diskWrite;
    private IntPtr memoryAvailable;
    private IntPtr memoryCache;

    public object? Read(string type) => type switch
    {
        "perf-cpu" => ReadCpuAndDisk(),
        "perf-memory" => ReadMemory(),
        "perf-network" => ReadNetwork(),
        _ => null
    };

    private object? ReadCpuAndDisk()
    {
        if (cpuQuery == IntPtr.Zero)
        {
            cpuQuery = OpenQuery();
            if (cpuQuery == IntPtr.Zero) return null;

            frequency = AddCounter(cpuQuery, @"\Processor Information(_Total)\Processor Frequency");
            processorPerformance = AddCounter(cpuQuery, @"\Processor Information(_Total)\% Processor Performance");
            diskRead = AddCounter(cpuQuery, @"\PhysicalDisk(_Total)\Disk Read Bytes/sec");
            diskWrite = AddCounter(cpuQuery, @"\PhysicalDisk(_Total)\Disk Write Bytes/sec");
        }

        if (!Collect(ref cpuQuery)) return null;
        var mhz = GetCounter(frequency);
        var read = GetCounter(diskRead);
        var write = GetCounter(diskWrite);
        return new
        {
            cpu = mhz is > 0 ? new[] { new CpuReading(mhz.Value, GetCounter(processorPerformance)) } : null,
            disk = read.HasValue || write.HasValue ? new[] { new DiskReading(read, write) } : null
        };
    }

    private object? ReadMemory()
    {
        if (memoryQuery == IntPtr.Zero)
        {
            memoryQuery = OpenQuery();
            if (memoryQuery == IntPtr.Zero) return null;
            memoryAvailable = AddCounter(memoryQuery, @"\Memory\Available Bytes");
            memoryCache = AddCounter(memoryQuery, @"\Memory\Cache Bytes");
        }

        if (!Collect(ref memoryQuery)) return null;
        var available = GetCounter(memoryAvailable);
        var cache = GetCounter(memoryCache);
        return available.HasValue && cache.HasValue
            ? new { availableBytes = available.Value, cacheBytes = cache.Value }
            : null;
    }

    private static IntPtr OpenQuery() =>
        PdhOpenQueryW(null, UIntPtr.Zero, out var query) == 0 ? query : IntPtr.Zero;

    private static IntPtr AddCounter(IntPtr query, string path) =>
        PdhAddEnglishCounterW(query, path, UIntPtr.Zero, out var counter) == 0 ? counter : IntPtr.Zero;

    private static bool Collect(ref IntPtr query)
    {
        if (PdhCollectQueryData(query) == 0) return true;
        CloseQuery(ref query);
        return false;
    }

    private static double? GetCounter(IntPtr counter) =>
        counter != IntPtr.Zero &&
        PdhGetFormattedCounterValue(counter, FormatDoubleWithoutCap, IntPtr.Zero, out var formatted) == 0 &&
        formatted.Status <= 1 && double.IsFinite(formatted.Value) && formatted.Value >= 0
            ? formatted.Value
            : null;

    private static List<NetworkReading> ReadNetwork()
    {
        var timestamp = Stopwatch.GetTimestamp().ToString(CultureInfo.InvariantCulture);
        var clockFrequency = Stopwatch.Frequency.ToString(CultureInfo.InvariantCulture);
        var readings = new List<NetworkReading>();
        foreach (var adapter in NetworkInterface.GetAllNetworkInterfaces())
        {
            if (adapter.OperationalStatus != OperationalStatus.Up ||
                adapter.NetworkInterfaceType is NetworkInterfaceType.Loopback or NetworkInterfaceType.Tunnel) continue;
            try
            {
                var counters = adapter.GetIPStatistics();
                if (counters.BytesSent < 0 || counters.BytesReceived < 0) continue;
                readings.Add(new NetworkReading(adapter.Name, adapter.Id, adapter.Description,
                    counters.BytesSent.ToString(CultureInfo.InvariantCulture),
                    counters.BytesReceived.ToString(CultureInfo.InvariantCulture), timestamp, clockFrequency));
            }
            catch (NetworkInformationException) { /* The adapter can disappear between enumeration and sampling. */ }
        }
        return readings;
    }

    public void Dispose()
    {
        CloseQuery(ref cpuQuery);
        CloseQuery(ref memoryQuery);
    }

    private static void CloseQuery(ref IntPtr query)
    {
        if (query == IntPtr.Zero) return;
        PdhCloseQuery(query);
        query = IntPtr.Zero;
    }

    private sealed record NetworkReading(string Name, string Id, string Description,
        string Tx, string Rx, string Timestamp, string Frequency);

    private sealed record CpuReading(
        [property: JsonPropertyName("ProcessorFrequency")] double Frequency,
        [property: JsonPropertyName("PercentProcessorPerformance")] double? Performance);

    private sealed record DiskReading(
        [property: JsonPropertyName("DiskReadBytesPersec")] double? Read,
        [property: JsonPropertyName("DiskWriteBytesPersec")] double? Write);

    [StructLayout(LayoutKind.Explicit)]
    private struct CounterValue
    {
        [FieldOffset(0)] public uint Status;
        [FieldOffset(8)] public double Value;
    }

    [DllImport("pdh.dll", CharSet = CharSet.Unicode, ExactSpelling = true)]
    private static extern uint PdhOpenQueryW(string? dataSource, UIntPtr userData, out IntPtr query);

    [DllImport("pdh.dll", CharSet = CharSet.Unicode, ExactSpelling = true)]
    private static extern uint PdhAddEnglishCounterW(IntPtr query, string path, UIntPtr userData, out IntPtr counter);

    [DllImport("pdh.dll")]
    private static extern uint PdhCollectQueryData(IntPtr query);

    [DllImport("pdh.dll")]
    private static extern uint PdhGetFormattedCounterValue(IntPtr counter, uint format, IntPtr counterType, out CounterValue value);

    [DllImport("pdh.dll")]
    private static extern uint PdhCloseQuery(IntPtr query);

}
