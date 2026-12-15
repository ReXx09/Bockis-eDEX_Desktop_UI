using System.Diagnostics;
using System.Text.Json;
using System.Runtime.Versioning;
using System.Runtime.InteropServices;
using System.Security.Principal;
using Microsoft.Win32;
using LibreHardwareMonitor.Hardware;

internal static class Program
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private static int Main(string[] args)
    {
        if (!OperatingSystem.IsWindows())
        {
            return 1;
        }

        if (args.Length == 1 && args[0] == "--audio-pipe") return AudioMixer.Serve();
        if (args.Length > 0 && args[0] == "--mixer") return AudioMixer.Run(args);
        if (args.Length > 0 && args[0] == "--spectrum")
        {
            Console.WriteLine(JsonSerializer.Serialize(AudioSpectrum.Read()));
            return 0;
        }

        var computer = new Computer
        {
            IsCpuEnabled = true,
            IsGpuEnabled = true,
            IsMemoryEnabled = true,
            IsMotherboardEnabled = true,
            IsControllerEnabled = true,
            IsNetworkEnabled = true,
            IsStorageEnabled = true,
            IsPowerMonitorEnabled = true
        };
        var opened = false;
        var lastSensorReading = Stopwatch.GetTimestamp();
        using var performance = new WindowsPerformance();

        while (Console.ReadLine() is { } line)
        {
            string? requestId = null;
            string? type = null;
            try
            {
                using var request = JsonDocument.Parse(line);
                var root = request.RootElement;
                requestId = root.TryGetProperty("id", out var id) ? id.GetString() : null;
                type = root.TryGetProperty("type", out var requestedType) ? requestedType.GetString() : null;
                if (type == "stop")
                {
                    break;
                }

                if (type?.StartsWith("perf-", StringComparison.Ordinal) == true)
                {
                    if (opened && Stopwatch.GetElapsedTime(lastSensorReading) >= TimeSpan.FromSeconds(30))
                    {
                        computer.Close();
                        opened = false;
                    }
                    WriteResponse(new { id = requestId, performance = performance.Read(type) });
                    continue;
                }

                if (type is not ("snapshot" or "scan"))
                {
                    throw new InvalidOperationException("Unbekannter Hardware-Monitor-Befehl");
                }

                lastSensorReading = Stopwatch.GetTimestamp();
                if (opened && type == "scan")
                {
                    computer.Close();
                    opened = false;
                }

                if (!opened)
                {
                    computer.Open();
                    opened = true;
                }

                var visitor = new SensorUpdateVisitor();
                computer.Accept(visitor);
                var sensors = ReadSensors(computer);
                var pawnIo = ReadPawnIoInstallation();
                var hwinfo = HwinfoGadgetTemperatures.Read();
                var state = sensors.Any(sensor => sensor.Value.HasValue) || hwinfo.HasReadings
                    ? "ready"
                    : !pawnIo.Installed
                        ? "missing-driver"
                        : visitor.Errors.Count > 0
                            ? "error"
                            : "waiting";

                WriteResponse(new HardwareSnapshot(
                    requestId,
                    state,
                    pawnIo.Installed,
                    pawnIo.Version,
                    IsElevated(),
                    DateTimeOffset.UtcNow,
                    sensors,
                    MergeErrors(pawnIo.Error, visitor.Errors),
                    ReadDrives(), hwinfo, ReadPawnIoService()));
            }
            catch (Exception error)
            {
                if (type?.StartsWith("perf-", StringComparison.Ordinal) == true)
                {
                    WriteResponse(new { id = requestId, performance = (object?)null, error = error.Message });
                    continue;
                }

                var pawnIo = ReadPawnIoInstallation();
                var hwinfo = HwinfoGadgetTemperatures.Read();
                WriteResponse(new HardwareSnapshot(
                    requestId,
                    hwinfo.HasReadings ? "ready" : "error",
                    pawnIo.Installed,
                    pawnIo.Version,
                    IsElevated(),
                    DateTimeOffset.UtcNow,
                    [],
                    MergeErrors(pawnIo.Error, [error.Message]),
                    ReadDrives(), hwinfo, ReadPawnIoService()));
            }
        }

        if (opened)
        {
            computer.Close();
        }

        return 0;
    }

    private static List<SensorReading> ReadSensors(Computer computer)
    {
        var sensors = new List<SensorReading>();
        foreach (var hardware in computer.Hardware)
        {
            CollectSensors(hardware, hardware, sensors);
        }

        return sensors;
    }

    private static void CollectSensors(IHardware hardware, IHardware rootHardware, List<SensorReading> sensors)
    {
        foreach (var sensor in hardware.Sensors)
        {
            float? value = sensor.Value is float reading && float.IsFinite(reading) ? reading : null;

            var name = string.IsNullOrWhiteSpace(sensor.Name)
                ? hardware.Name
                : $"{hardware.Name}: {sensor.Name}";
            sensors.Add(new SensorReading(
                name.Length > 180 ? name[..180] : name,
                value,
                UnitFor(sensor.SensorType.ToString()),
                sensor.Identifier.ToString(),
                sensor.Name,
                sensor.SensorType.ToString(),
                hardware.Identifier.ToString(),
                hardware.Name,
                hardware.HardwareType.ToString(),
                rootHardware.Identifier.ToString(),
                rootHardware.Name,
                rootHardware.HardwareType.ToString()));
        }

        foreach (var subHardware in hardware.SubHardware)
        {
            CollectSensors(subHardware, rootHardware, sensors);
        }
    }

    private static string UnitFor(string sensorType) => sensorType.ToLowerInvariant() switch
    {
        "temperature" => "°C",
        "load" or "control" or "level" => "%",
        "clock" => "MHz",
        "power" => "W",
        "fan" => "RPM",
        "voltage" => "V",
        "current" => "A",
        "data" => "GB",
        "smalldata" => "MB",
        "throughput" => "B/s",
        "time" => "s",
        "energy" => "Wh",
        "noise" => "dB",
        _ => ""
    };

    private static List<DriveReading> ReadDrives()
    {
        var drives = new List<DriveReading>();
        DriveInfo[] availableDrives;
        try { availableDrives = DriveInfo.GetDrives(); }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException)
        {
            return drives;
        }
        foreach (var drive in availableDrives)
        {
            if (drive.DriveType != DriveType.Fixed) continue;
            try
            {
                if (!drive.IsReady) continue;
                drives.Add(new DriveReading(drive.Name, drive.TotalSize, drive.AvailableFreeSpace, null));
            }
            catch (Exception error) when (error is IOException or UnauthorizedAccessException)
            {
                drives.Add(new DriveReading(drive.Name, null, null, error.Message));
            }
        }
        return drives;
    }

    [SupportedOSPlatform("windows")]
    private static bool? IsElevated()
    {
        try
        {
            using var identity = WindowsIdentity.GetCurrent();
            return new WindowsPrincipal(identity).IsInRole(WindowsBuiltInRole.Administrator);
        }
        catch { return null; }
    }

    [SupportedOSPlatform("windows")]
    private static PawnIoInstallation ReadPawnIoInstallation()
    {
        try
        {
            const string subKeyPath = @"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\PawnIO";
            foreach (var view in new[] { RegistryView.Registry64, RegistryView.Registry32 })
            {
                using var hive = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, view);
                using var key = hive.OpenSubKey(subKeyPath);
                if (key is null)
                {
                    continue;
                }

                var version = key.GetValue("DisplayVersion") as string;
                return new PawnIoInstallation(true, version, null);
            }

            return new PawnIoInstallation(false, null, null);
        }
        catch (Exception error)
        {
            return new PawnIoInstallation(false, null, $"PawnIO-Status konnte nicht gelesen werden: {error.Message}");
        }
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct ServiceStatus
    {
        public uint ServiceType, CurrentState, ControlsAccepted, Win32ExitCode,
            ServiceSpecificExitCode, CheckPoint, WaitHint;
    }
    [DllImport("advapi32.dll", EntryPoint = "OpenSCManagerW", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr OpenSCManager(string? machine, string? database, uint access);
    [DllImport("advapi32.dll", EntryPoint = "OpenServiceW", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr OpenService(IntPtr manager, string name, uint access);
    [DllImport("advapi32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool QueryServiceStatus(IntPtr service, out ServiceStatus status);
    [DllImport("advapi32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CloseServiceHandle(IntPtr handle);
    private static string ReadPawnIoService()
    {
        IntPtr manager = IntPtr.Zero, service = IntPtr.Zero;
        try
        {
            manager = OpenSCManager(null, null, 1);
            if (manager == IntPtr.Zero) return Marshal.GetLastWin32Error() == 5 ? "access-denied" : "unknown";
            service = OpenService(manager, "PawnIO", 4);
            if (service == IntPtr.Zero) return Marshal.GetLastWin32Error() switch { 1060 => "not-found", 5 => "access-denied", _ => "unknown" };
            if (!QueryServiceStatus(service, out var status)) return Marshal.GetLastWin32Error() == 5 ? "access-denied" : "unknown";
            return status.CurrentState switch { 1 => "stopped", 2 => "start-pending", 3 => "stop-pending", 4 => "running", 5 => "continue-pending", 6 => "pause-pending", 7 => "paused", _ => "unknown" };
        }
        catch { return "unknown"; }
        finally
        {
            if (service != IntPtr.Zero) CloseServiceHandle(service);
            if (manager != IntPtr.Zero) CloseServiceHandle(manager);
        }
    }

    private static string? MergeErrors(string? registryError, IReadOnlyCollection<string> errors)
    {
        var messages = new List<string>();
        if (!string.IsNullOrWhiteSpace(registryError))
        {
            messages.Add(registryError);
        }

        messages.AddRange(errors.Where(message => !string.IsNullOrWhiteSpace(message)).Take(4));
        var combined = string.Join(" · ", messages);
        return combined.Length > 600 ? combined[..600] : string.IsNullOrEmpty(combined) ? null : combined;
    }

    private static void WriteResponse<T>(T snapshot)
    {
        Console.Out.WriteLine(JsonSerializer.Serialize(snapshot, JsonOptions));
        Console.Out.Flush();
    }

    private sealed class SensorUpdateVisitor : IVisitor
    {
        public List<string> Errors { get; } = [];

        public void VisitComputer(IComputer computer) => computer.Traverse(this);

        public void VisitHardware(IHardware hardware)
        {
            try
            {
                hardware.Update();
            }
            catch (Exception error)
            {
                if (Errors.Count < 4)
                {
                    Errors.Add($"{hardware.Name}: {error.Message}");
                }
            }

            foreach (var subHardware in hardware.SubHardware)
            {
                subHardware.Accept(this);
            }
        }

        public void VisitSensor(ISensor sensor) { }

        public void VisitParameter(IParameter parameter) { }
    }

    private sealed record PawnIoInstallation(bool Installed, string? Version, string? Error);
    private sealed record SensorReading(
        string Name, float? Value, string Unit,
        string Id, string SensorName, string SensorType,
        string HardwareId, string HardwareName, string HardwareType,
        string RootHardwareId, string RootHardwareName, string RootHardwareType);
    private sealed record DriveReading(string Name, long? TotalBytes, long? FreeBytes, string? Error);
    private sealed record HardwareSnapshot(
        string? Id,
        string State,
        bool PawnIoInstalled,
        string? PawnIoVersion,
        bool? Elevated,
        DateTimeOffset SampleAt,
        IReadOnlyList<SensorReading> Sensors,
        string? Error,
        IReadOnlyList<DriveReading> Drives,
        HwinfoGadgetTemperatures.Snapshot Hwinfo, string PawnIoService);
}
