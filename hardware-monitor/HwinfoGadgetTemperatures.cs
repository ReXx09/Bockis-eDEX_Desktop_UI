using System.Globalization;
using System.Runtime.InteropServices;
using System.Runtime.Versioning;
using System.Text.RegularExpressions;
using Microsoft.Win32;
using Microsoft.Win32.SafeHandles;

// Read-only consumer of HWiNFO's user-enabled Gadget export. No driver, process
// startup, registry writes or Shared Memory license-limit workarounds.
[SupportedOSPlatform("windows")]
internal static class HwinfoGadgetTemperatures
{
    private const string ExportKey = @"SOFTWARE\HWiNFO64\VSB";
    private static readonly TimeSpan MaximumAge = TimeSpan.FromSeconds(15);
    internal sealed record Reading(float Value, string Label, string Sensor, string Id);
    internal sealed record Snapshot(string Status, string? Hive, DateTimeOffset? UpdatedAt,
        Reading? Cpu, Reading? Board, IReadOnlyDictionary<string, Reading> Drives, IReadOnlyList<Reading> Readings)
    {
        public bool HasReadings => Readings.Count != 0;
    }

    [DllImport("advapi32.dll", EntryPoint = "RegQueryInfoKeyW", CharSet = CharSet.Unicode)]
    private static extern int RegQueryInfoKey(SafeRegistryHandle key, IntPtr keyClass,
        IntPtr classLength, IntPtr reserved, IntPtr subKeys, IntPtr maxSubKeyLength,
        IntPtr maxClassLength, IntPtr values, IntPtr maxValueNameLength,
        IntPtr maxValueLength, IntPtr securityDescriptor, out long lastWriteTime);

    private static DateTimeOffset? LastWrite(RegistryKey key)
    {
        int result = RegQueryInfoKey(key.Handle, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero,
            IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero,
            IntPtr.Zero, IntPtr.Zero, out long fileTime);
        if (result != 0 || fileTime <= 0) return null;
        return new DateTimeOffset(DateTime.FromFileTimeUtc(fileTime));
    }

    internal static Snapshot Read()
    {
        Snapshot? diagnostic = null;
        foreach (var (hive, name) in new[] { (RegistryHive.CurrentUser, "HKCU"), (RegistryHive.LocalMachine, "HKLM") })
        {
            try
            {
                using var root = RegistryKey.OpenBaseKey(hive, RegistryView.Registry64);
                using var key = root.OpenSubKey(ExportKey, writable: false);
                if (key is null) continue;
                var before = LastWrite(key);
                var age = before.HasValue ? DateTimeOffset.UtcNow - before.Value : TimeSpan.MaxValue;
                if (before is null || age < TimeSpan.FromSeconds(-2) || age > MaximumAge)
                {
                    diagnostic ??= Empty("stale", name, before);
                    continue;
                }
                var rows = new List<Reading>();
                foreach (var entry in key.GetValueNames().Where(n => Regex.IsMatch(n, @"^Label\d{1,5}$")).Take(4096))
                {
                    string index = entry[5..];
                    var label = key.GetValue(entry)?.ToString()?.Trim();
                    var sensor = key.GetValue("Sensor" + index)?.ToString()?.Trim();
                    var formatted = key.GetValue("Value" + index)?.ToString()?.Trim();
                    var raw = key.GetValue("ValueRaw" + index);
                    // Never treat clock/load values, Fahrenheit or thermal headroom as Celsius.
                    if (string.IsNullOrWhiteSpace(label) || string.IsNullOrWhiteSpace(sensor) ||
                        formatted is null || !Regex.IsMatch(formatted, @"(?:°\s*C|℃)$", RegexOptions.IgnoreCase) ||
                        Regex.IsMatch(label, @"distance|tjmax|headroom|offset", RegexOptions.IgnoreCase)) continue;
                    string? number = raw is IFormattable formattable ? formattable.ToString(null, CultureInfo.InvariantCulture) : raw?.ToString();
                    if (number is null || !Regex.IsMatch(number.Trim(), @"^-?\d+(?:[.,]\d+)?$") ||
                        !float.TryParse(number.Replace(',', '.'), NumberStyles.Float, CultureInfo.InvariantCulture, out var value) ||
                        !float.IsFinite(value) || value < -50 || value > 150) continue;
                    var id = Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(System.Text.Json.JsonSerializer.Serialize(new[] { name, sensor, label }))));
                    rows.Add(new Reading(value, label, sensor, id));
                }
                var after = LastWrite(key);
                if (before != after) { diagnostic ??= Empty("updating", name, after); continue; }
                Reading? Unique(Func<Reading, bool> predicate) { var matches = rows.Where(predicate).Take(2).ToArray(); return matches.Length == 1 ? matches[0] : null; }
                Reading? Named(string label) => Unique(r => r.Label.Equals(label, StringComparison.OrdinalIgnoreCase));
                var cpu = Named("BOCKIS CPU TEMP") ?? Unique(r => r.Label.Equals("CPU Package", StringComparison.OrdinalIgnoreCase) && Regex.IsMatch(r.Sensor, @"\bCPU\b", RegexOptions.IgnoreCase));
                var board = Named("BOCKIS BOARD TEMP");
                var drives = new Dictionary<string, Reading>();
                for (char letter = 'A'; letter <= 'Z'; letter++)
                {
                    var drive = Named($"BOCKIS DISK {letter}:");
                    if (drive is not null) drives.Add($"{letter}:", drive);
                }
                var uniqueRows = rows.GroupBy(r => r.Id).Where(g => g.Count() == 1).Select(g => g.First()).ToArray();
                var result = new Snapshot(uniqueRows.Length > 0 ? "ready" : "no-matching-temperature", name, after, cpu, board, drives, uniqueRows);
                if (result.HasReadings) return result;
                diagnostic = result;
            }
            catch (Exception error) when (error is IOException or UnauthorizedAccessException or System.Security.SecurityException or ArgumentException)
            {
                diagnostic ??= Empty("unavailable", name, null);
            }
        }
        return diagnostic ?? Empty("not-configured", null, null);
    }
    private static Snapshot Empty(string status, string? hive, DateTimeOffset? timestamp) =>
        new(status, hive, timestamp, null, null, new Dictionary<string, Reading>(), Array.Empty<Reading>());
}
