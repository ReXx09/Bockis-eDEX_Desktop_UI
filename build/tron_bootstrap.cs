using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using Microsoft.Win32;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Principal;
using System.Text;
using System.Threading;
using System.Drawing;
using System.Windows.Forms;
using System.ServiceProcess;

internal static class TronBootstrap
{
    private const string PayloadResource = "TRON_PAYLOAD.exe";
    private const string UpdatePathPrefix = "/BOCKISUPDATE=";
    private const uint SnapshotProcesses = 0x00000002;

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
    private struct ProcessEntry
    {
        public uint Size;
        public uint Usage;
        public uint ProcessId;
        public IntPtr DefaultHeapId;
        public uint ModuleId;
        public uint ThreadCount;
        public uint ParentProcessId;
        public int BasePriority;
        public uint Flags;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)]
        public string ExecutableName;
    }

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr CreateToolhelp32Snapshot(uint flags, uint processId);

    [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    private static extern bool Process32First(IntPtr snapshot, ref ProcessEntry entry);

    [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    private static extern bool Process32Next(IntPtr snapshot, ref ProcessEntry entry);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool CloseHandle(IntPtr handle);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr GetConsoleWindow();

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool AllocConsole();

    private static bool consoleAvailable;

    private static bool EnsureConsole()
    {
        if (GetConsoleWindow() == IntPtr.Zero) AllocConsole();
        return GetConsoleWindow() != IntPtr.Zero;
    }

    private static void WriteLine(string text, ConsoleColor color)
    {
        if (!consoleAvailable) return;
        try
        {
            Console.ForegroundColor = color;
            Console.WriteLine(text);
            Console.ResetColor();
        }
        catch (IOException)
        {
            consoleAvailable = false;
        }
    }

    private static void Beep(int frequency, int duration)
    {
        if (!consoleAvailable) return;
        try { Console.Beep(frequency, duration); } catch { }
    }

    private static string FormatSize(long bytes)
    {
        if (bytes >= 1024L * 1024L) return (bytes / 1024d / 1024d).ToString("0.0") + " MB";
        if (bytes >= 1024L) return (bytes / 1024d).ToString("0.0") + " KB";
        return bytes + " B";
    }

    private static void WriteSection(string title)
    {
        string label = " :: " + title.ToUpperInvariant() + " ";
        int width = Math.Max(8, 58 - label.Length);
        WriteLine("  " + label + new string('-', width), ConsoleColor.Yellow);
    }

    private sealed class SetupChoice
    {
        public string Path;
        public bool Windhawk;
        public bool WindhawkSilent;
        public bool WindhawkTray;
        public string WindhawkChannel = "stable";
        public bool WindhawkBetaUpgradeApproved;
        public bool Rainmeter;
        public bool ExplorerPage;
        public bool TaskbarPage;
        public bool StartPage;
        public bool DesktopShortcut = true;
        public bool StartMenuShortcut = true;
        public bool LaunchAfter = false;
    }

    private static bool IsWindhawkInstalled()
    {
        string[] candidates = {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "Windhawk", "windhawk.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Windhawk", "windhawk.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Windhawk", "windhawk.exe")
        };
        foreach (string candidate in candidates) if (File.Exists(candidate)) return true;
        foreach (RegistryHive hive in new RegistryHive[] { RegistryHive.CurrentUser, RegistryHive.LocalMachine })
        {
            foreach (RegistryView view in new RegistryView[] { RegistryView.Registry64, RegistryView.Registry32 })
            {
                try
                {
                    using (RegistryKey baseKey = RegistryKey.OpenBaseKey(hive, view))
                    using (RegistryKey uninstall = baseKey.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall"))
                    {
                        if (uninstall == null) continue;
                        foreach (string name in uninstall.GetSubKeyNames())
                        {
                            using (RegistryKey item = uninstall.OpenSubKey(name))
                            {
                                string display = item == null ? "" : Convert.ToString(item.GetValue("DisplayName", ""));
                                if (display.StartsWith("Windhawk", StringComparison.OrdinalIgnoreCase)
                                    && item != null
                                    && ResolveWindhawkExecutable(
                                        Convert.ToString(item.GetValue("InstallLocation", "")),
                                        Convert.ToString(item.GetValue("DisplayIcon", ""))) != null) return true;
                            }
                        }
                    }
                }
                catch { /* inspection is best-effort */ }
            }
        }
        return false;
    }

    private static string ResolveWindhawkExecutable(string installLocation, string displayIcon)
    {
        if (!string.IsNullOrWhiteSpace(installLocation))
        {
            string executable = Path.Combine(installLocation.Trim(), "windhawk.exe");
            if (File.Exists(executable)) return executable;
        }
        if (string.IsNullOrWhiteSpace(displayIcon)) return null;
        string icon = displayIcon.Trim();
        if (icon.StartsWith("\"", StringComparison.Ordinal))
        {
            int end = icon.IndexOf('"', 1);
            if (end > 1) icon = icon.Substring(1, end - 1);
        }
        else
        {
            int end = icon.IndexOf(".exe", StringComparison.OrdinalIgnoreCase);
            if (end >= 0) icon = icon.Substring(0, end + 4);
        }
        return File.Exists(icon) ? icon : null;
    }

    private static string FindWindhawkExecutable()
    {
        string[] candidates = {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "Windhawk", "windhawk.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Windhawk", "windhawk.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Windhawk", "windhawk.exe")
        };
        foreach (string candidate in candidates) if (File.Exists(candidate)) return candidate;
        foreach (RegistryHive hive in new RegistryHive[] { RegistryHive.CurrentUser, RegistryHive.LocalMachine })
        {
            foreach (RegistryView view in new RegistryView[] { RegistryView.Registry64, RegistryView.Registry32 })
            {
                try
                {
                    using (RegistryKey baseKey = RegistryKey.OpenBaseKey(hive, view))
                    using (RegistryKey uninstall = baseKey.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall"))
                    {
                        if (uninstall == null) continue;
                        foreach (string name in uninstall.GetSubKeyNames())
                        {
                            using (RegistryKey item = uninstall.OpenSubKey(name))
                            {
                                string display = item == null ? "" : Convert.ToString(item.GetValue("DisplayName", ""));
                                if (!display.StartsWith("Windhawk", StringComparison.OrdinalIgnoreCase) || item == null) continue;
                                string executable = ResolveWindhawkExecutable(
                                    Convert.ToString(item.GetValue("InstallLocation", "")),
                                    Convert.ToString(item.GetValue("DisplayIcon", "")));
                                if (executable != null) return executable;
                            }
                        }
                    }
                }
                catch { /* inspection is best-effort */ }
            }
        }
        return null;
    }

    // The CLI is the feature BOCKIS requires; the existence of windhawk.exe alone
    // does not mean an existing 1.x installation supports the BOCKIS mod editor.
    private static bool HasCompatibleWindhawkCli(string executable)
    {
        if (string.IsNullOrEmpty(executable)) return false;
        string directory = Path.GetDirectoryName(executable);
        if (string.IsNullOrEmpty(directory)) return false;
        string cli = Path.Combine(directory, "windhawk-cli.exe");
        if (!File.Exists(cli)) return false;
        try
        {
            using (Process process = new Process())
            {
                process.StartInfo = new ProcessStartInfo {
                    FileName = cli,
                    Arguments = "--version",
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    RedirectStandardOutput = true,
                    RedirectStandardError = false
                };
                process.Start();
                if (!process.WaitForExit(3500)) {
                    try { process.Kill(); } catch { }
                    return false;
                }
                string version = process.StandardOutput.ReadToEnd();
                return process.ExitCode == 0
                    && version.IndexOf("2.0.0-beta.1", StringComparison.OrdinalIgnoreCase) >= 0;
            }
        }
        catch { return false; }
    }

    private static bool HasDifferentWindhawkCli(string executable)
    {
        if (string.IsNullOrEmpty(executable)) return false;
        string directory = Path.GetDirectoryName(executable);
        return !string.IsNullOrEmpty(directory)
            && File.Exists(Path.Combine(directory, "windhawk-cli.exe"))
            && !HasCompatibleWindhawkCli(executable);
    }

    private static bool ConfigureGraphically(SetupChoice selection)
    {
        string existingExe = FindWindhawkExecutable();
        bool installed = existingExe != null;
        bool hasBetaCli = HasCompatibleWindhawkCli(existingExe);
        bool differentCli = HasDifferentWindhawkCli(existingExe);
        using (Form form = new Form())
        {
            form.Text = "BOCKIS // eDEX INSTALL SYSTEM";
            form.StartPosition = FormStartPosition.CenterScreen;
            form.ClientSize = new Size(1060, 720);
            form.MinimumSize = new Size(900, 660);
            form.BackColor = Color.FromArgb(8, 17, 27);
            form.ForeColor = Color.FromArgb(215, 235, 245);
            form.Font = new Font("Segoe UI", 10f);
            form.FormBorderStyle = FormBorderStyle.Sizable;
            Color cyan = Color.FromArgb(0, 196, 255);
            Color muted = Color.FromArgb(152, 180, 200);
            Color panelBg = Color.FromArgb(17, 32, 47);

            Label heading = new Label { Text = "BOCKIS // eDEX INSTALL SYSTEM", Font = new Font("Segoe UI", 21f, FontStyle.Bold), ForeColor = cyan, AutoSize = true, Location = new Point(32, 22) };
            Label subheading = new Label { Text = InstallerLanguage.T("installer.subheading"), ForeColor = muted, AutoSize = true, Location = new Point(35, 76) };
            form.Controls.Add(heading); form.Controls.Add(subheading);

            TableLayoutPanel columns = new TableLayoutPanel { Left = 28, Top = 120, Width = 1000, Height = 505, Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right, ColumnCount = 2, RowCount = 1, BackColor = form.BackColor };
            columns.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 59));
            columns.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 41));
            form.Controls.Add(columns);
            Panel list = new Panel { Dock = DockStyle.Fill, AutoScroll = true, BackColor = panelBg, Padding = new Padding(19, 12, 14, 12) };
            Panel details = new Panel { Dock = DockStyle.Fill, BackColor = Color.FromArgb(14, 27, 42), Padding = new Padding(20) };
            columns.Controls.Add(list, 0, 0); columns.Controls.Add(details, 1, 0);

            int y = 12;
            Action<string> section = name => {
                Label label = new Label { Text = name, Font = new Font("Segoe UI", 11f, FontStyle.Bold), ForeColor = cyan, Left = 15, Top = y, Width = 505, Height = 31 };
                list.Controls.Add(label); y += 35;
            };
            Action<string> desc = value => {
                Label label = new Label { Text = value, ForeColor = muted, Left = 43, Top = y, Width = 490, Height = 39, Font = new Font("Segoe UI", 8.5f) };
                list.Controls.Add(label); y += 40;
            };
            Func<string, bool, CheckBox> checkbox = (name, isChecked) => {
                CheckBox cb = new CheckBox { Text = name, Checked = isChecked, Left = 15, Top = y, Width = 520, Height = 31, ForeColor = Color.FromArgb(230, 246, 255), FlatStyle = FlatStyle.Flat, Font = new Font("Segoe UI", 10f) };
                cb.FlatAppearance.CheckedBackColor = cyan;
                list.Controls.Add(cb); y += 31;
                return cb;
            };

            section(InstallerLanguage.T("installer.section.core"));
            CheckBox core = checkbox(InstallerLanguage.T("installer.core"), true);
            core.Enabled = false;
            desc(InstallerLanguage.T("installer.core.desc"));
            CheckBox desktop = checkbox(InstallerLanguage.T("installer.shortcut.desktop"), true);
            CheckBox startmenu = checkbox(InstallerLanguage.T("installer.shortcut.start"), true);
            y += 8;
            section(InstallerLanguage.T("installer.section.windows"));
            CheckBox windhawk = checkbox(installed ? InstallerLanguage.T("installer.windhawk.existing") : InstallerLanguage.T("installer.windhawk.install"), false);
            desc(installed ? InstallerLanguage.T("installer.windhawk.existing.desc") : InstallerLanguage.T("installer.windhawk.install.desc"));
            // A stable runtime is the default. A beta requires an explicit choice;
            // upgrading an already installed runtime requires a second opt-in.
            Label channelLabel = new Label { Text = InstallerLanguage.T("installer.windhawk.channel.title"), Left = 15, Top = y, Width = 500, Height = 23, ForeColor = cyan };
            list.Controls.Add(channelLabel); y += 24;
            ComboBox windhawkChannel = new ComboBox { Left = 15, Top = y, Width = 505, DropDownStyle = ComboBoxStyle.DropDownList, FlatStyle = FlatStyle.Flat, BackColor = Color.FromArgb(26, 45, 62), ForeColor = Color.White };
            windhawkChannel.Items.Add(InstallerLanguage.T("installer.windhawk.channel.stable"));
            windhawkChannel.Items.Add(InstallerLanguage.T("installer.windhawk.channel.beta"));
            windhawkChannel.SelectedIndex = hasBetaCli ? 1 : 0;
            list.Controls.Add(windhawkChannel); y += 37;
            desc(InstallerLanguage.T("installer.windhawk.channel.desc"));
            CheckBox betaUpgrade = checkbox(InstallerLanguage.T("installer.windhawk.upgrade"), false);
            desc(InstallerLanguage.T("installer.windhawk.upgrade.desc"));
            CheckBox windhawkSilent = checkbox(InstallerLanguage.T("installer.windhawk.silent"), false);
            desc(InstallerLanguage.T("installer.windhawk.silent.desc"));
            CheckBox windhawkTray = checkbox(InstallerLanguage.T("installer.windhawk.tray"), true);
            desc(InstallerLanguage.T("installer.windhawk.tray.desc"));
            CheckBox explorer = checkbox(InstallerLanguage.T("installer.explorer"), false);
            CheckBox taskbar = checkbox(InstallerLanguage.T("installer.taskbar"), false);
            CheckBox startStyler = checkbox(InstallerLanguage.T("installer.startmenu"), false);
            desc(InstallerLanguage.T("installer.mods.desc"));
            y += 8;
            section(InstallerLanguage.T("installer.section.extras"));
            CheckBox rainmeter = checkbox(InstallerLanguage.T("installer.rainmeter"), false);
            desc(InstallerLanguage.T("installer.rainmeter.desc"));
            CheckBox launch = checkbox(InstallerLanguage.T("installer.launch"), selection.LaunchAfter);
            y += 10;
            section(InstallerLanguage.T("installer.section.path"));
            TextBox pathField = new TextBox { Text = selection.Path, Left = 15, Top = y, Width = 410, Font = new Font("Segoe UI", 9f), BackColor = Color.FromArgb(26, 45, 62), ForeColor = Color.White, BorderStyle = BorderStyle.FixedSingle };
            Button browse = new Button { Text = "…", Left = 435, Top = y - 2, Width = 45, Height = 29, BackColor = Color.FromArgb(30, 71, 99), ForeColor = Color.White, FlatStyle = FlatStyle.Flat };
            list.Controls.Add(pathField); list.Controls.Add(browse); y += 50;
            browse.Click += (sender, ev) => { using (FolderBrowserDialog picker = new FolderBrowserDialog()) { picker.SelectedPath = pathField.Text; if (picker.ShowDialog(form) == DialogResult.OK) pathField.Text = picker.SelectedPath; } };

            Label infoTitle = new Label { Text = InstallerLanguage.T("installer.details.title"), Left = 19, Top = 18, Width = 350, Height = 38, ForeColor = cyan, Font = new Font("Segoe UI", 14f, FontStyle.Bold) };
            Label info = new Label { Text = InstallerLanguage.T("installer.details.default"), Left = 19, Top = 64, Width = 350, Height = 205, ForeColor = muted, Font = new Font("Segoe UI", 10f) };
            Label status = new Label { Left = 19, Top = 292, Width = 340, Height = 120, ForeColor = Color.FromArgb(125, 224, 182), Font = new Font("Consolas", 9f) };
            details.Controls.Add(infoTitle); details.Controls.Add(info); details.Controls.Add(status);
            Action refresh = () => {
                bool requested = explorer.Checked || taskbar.Checked || startStyler.Checked;
                // Selected mod help requires an explicit Windhawk choice but never forces installation.
                if (requested && !windhawk.Checked) windhawk.Checked = true;
                bool beta = windhawkChannel.SelectedIndex == 1;
                betaUpgrade.Enabled = installed && !hasBetaCli && windhawk.Checked && beta;
                if (!betaUpgrade.Enabled) betaUpgrade.Checked = false;
                windhawkChannel.Enabled = windhawk.Checked && !hasBetaCli;
                windhawkSilent.Enabled = windhawk.Checked && (!installed || betaUpgrade.Enabled && betaUpgrade.Checked);
                windhawkTray.Enabled = windhawk.Checked;
                status.Text = "CORE ............ READY\nWINDHAWK ........ " + (windhawk.Checked ? installed ? hasBetaCli ? "2.0 CLI READY" : beta && betaUpgrade.Checked ? "BETA UPGRADE" : "EXISTING" : beta ? "2.0 BETA" : "STABLE" : "SKIPPED")
                    + "\nMOD GUIDANCE .... " + (requested ? "SELECTED" : "NONE") + "\nRAINMETER ........ " + (rainmeter.Checked ? "SELECTED" : "SKIPPED");
            };
            windhawk.CheckedChanged += (sender, ev) => {
                if (!windhawk.Checked) { explorer.Checked = false; taskbar.Checked = false; startStyler.Checked = false; }
                info.Text = InstallerLanguage.T("installer.details.windhawk");
                refresh();
            };
            windhawkChannel.SelectedIndexChanged += (sender, ev) => refresh();
            betaUpgrade.CheckedChanged += (sender, ev) => refresh();
            explorer.CheckedChanged += (sender, ev) => {
                if (explorer.Checked && !hasBetaCli) windhawkChannel.SelectedIndex = 1;
                info.Text = InstallerLanguage.T("installer.details.explorer"); refresh();
            };
            taskbar.CheckedChanged += (sender, ev) => {
                if (taskbar.Checked && !hasBetaCli) windhawkChannel.SelectedIndex = 1;
                info.Text = InstallerLanguage.T("installer.details.taskbar"); refresh();
            };
            startStyler.CheckedChanged += (sender, ev) => {
                if (startStyler.Checked && !hasBetaCli) windhawkChannel.SelectedIndex = 1;
                info.Text = InstallerLanguage.T("installer.details.start"); refresh();
            };
            rainmeter.CheckedChanged += (sender, ev) => { info.Text = InstallerLanguage.T("installer.details.rainmeter"); refresh(); };
            refresh();

            Panel footer = new Panel { Dock = DockStyle.Bottom, Height = 80, BackColor = Color.FromArgb(10, 24, 37) };
            form.Controls.Add(footer);
            Label footText = new Label { Text = InstallerLanguage.T("installer.footer"), ForeColor = muted, Left = 30, Top = 12, Width = 700, Height = 25 };
            footer.Controls.Add(footText);
            Button cancel = new Button { Text = InstallerLanguage.T("installer.cancel"), Width = 145, Height = 38, Left = 720, Top = 32, Anchor = AnchorStyles.Right | AnchorStyles.Bottom, FlatStyle = FlatStyle.Flat, ForeColor = Color.White, BackColor = Color.FromArgb(40, 57, 74), DialogResult = DialogResult.Cancel };
            Button proceed = new Button { Text = InstallerLanguage.T("installer.next"), Width = 145, Height = 38, Left = 885, Top = 32, Anchor = AnchorStyles.Right | AnchorStyles.Bottom, FlatStyle = FlatStyle.Flat, ForeColor = Color.Black, BackColor = cyan };
            footer.Controls.Add(cancel); footer.Controls.Add(proceed);
            form.CancelButton = cancel;
            proceed.Click += (sender, ev) => {
                if (string.IsNullOrWhiteSpace(pathField.Text)) { MessageBox.Show(form, InstallerLanguage.T("installer.path.required"), "BOCKIS Setup", MessageBoxButtons.OK, MessageBoxIcon.Warning); return; }
                bool wantsBeta = windhawk.Checked && windhawkChannel.SelectedIndex == 1;
                bool upgrading = installed && !hasBetaCli && wantsBeta;
                if (upgrading && differentCli) {
                    MessageBox.Show(form, InstallerLanguage.T("installer.windhawk.differentCli"), "Windhawk", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                    return;
                }
                if (upgrading && !betaUpgrade.Checked) {
                    MessageBox.Show(form, InstallerLanguage.T("installer.windhawk.upgrade.required"), "Windhawk", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                    return;
                }
                if (wantsBeta && !hasBetaCli && MessageBox.Show(form,
                    InstallerLanguage.T("installer.windhawk.beta.warning"), "BOCKIS // WINDHAWK 2.0 BETA",
                    MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) != DialogResult.Yes) return;
                string channel = wantsBeta ? "beta" : "stable";
                string summary = InstallerLanguage.Format("installer.confirm.summary", new System.Collections.Generic.Dictionary<string, string> {
                    { "channel", wantsBeta ? "2.0.0-beta.1 (pre-release)" : "1.7.3 (stable)" },
                    { "windhawk", windhawk.Checked ? (!installed || upgrading ? InstallerLanguage.T("installer.status.install") : InstallerLanguage.T("installer.status.existing")) : InstallerLanguage.T("installer.status.skip") },
                    { "silent", windhawk.Checked && !installed && windhawkSilent.Checked ? InstallerLanguage.T("installer.yes") : InstallerLanguage.T("installer.no") },
                    { "tray", windhawk.Checked && windhawkTray.Checked ? InstallerLanguage.T("installer.yes") : InstallerLanguage.T("installer.no") },
                    { "rainmeter", rainmeter.Checked ? InstallerLanguage.T("installer.status.install") : InstallerLanguage.T("installer.status.skip") },
                    { "mods", explorer.Checked || taskbar.Checked || startStyler.Checked ? InstallerLanguage.T("installer.status.open") : InstallerLanguage.T("installer.status.none") },
                    { "path", pathField.Text }
                });
                if (MessageBox.Show(form, summary, InstallerLanguage.T("installer.confirm.title"), MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2) != DialogResult.Yes) return;
                selection.Path = pathField.Text.Trim();
                selection.Windhawk = windhawk.Checked && (!installed || upgrading);
                selection.WindhawkChannel = channel;
                selection.WindhawkBetaUpgradeApproved = upgrading && betaUpgrade.Checked;
                selection.WindhawkSilent = selection.Windhawk && windhawkSilent.Checked;
                selection.WindhawkTray = windhawk.Checked && windhawkTray.Checked;
                selection.Rainmeter = rainmeter.Checked;
                selection.ExplorerPage = explorer.Checked; selection.TaskbarPage = taskbar.Checked; selection.StartPage = startStyler.Checked;
                selection.DesktopShortcut = desktop.Checked; selection.StartMenuShortcut = startmenu.Checked; selection.LaunchAfter = launch.Checked;
                form.DialogResult = DialogResult.OK; form.Close();
            };
            return form.ShowDialog() == DialogResult.OK;
        }
    }

    private static void OpenModPage(string url)
    {
        try { Process.Start(new ProcessStartInfo { FileName = url, UseShellExecute = true }); }
        catch (Exception error) { WriteLine("  [WARN] Mod-Seite konnte nicht geöffnet werden: " + error.Message, ConsoleColor.DarkYellow); }
    }

    private static void RestartExistingApp(string installPath)
    {
        string executable = Path.Combine(installPath, "Bockis-eDEX Desktop UI.exe");
        if (!File.Exists(executable)) return;
        try { Process.Start(new ProcessStartInfo { FileName = executable, UseShellExecute = true, WorkingDirectory = installPath }); }
        catch (Exception error) { WriteLine("  [WARN] Die vorhandene BOCKIS-Version konnte nicht erneut gestartet werden: " + error.Message, ConsoleColor.DarkYellow); }
    }

    private static bool TryGetParentInstallPath(out string installPath)
    {
        installPath = null;
        IntPtr snapshot = CreateToolhelp32Snapshot(SnapshotProcesses, 0);
        if (snapshot == IntPtr.Zero || snapshot == new IntPtr(-1)) return false;
        try
        {
            ProcessEntry entry = new ProcessEntry { Size = (uint)Marshal.SizeOf(typeof(ProcessEntry)) };
            uint parentProcessId = 0;
            uint currentProcessId = (uint)Process.GetCurrentProcess().Id;
            if (Process32First(snapshot, ref entry))
            {
                do
                {
                    if (entry.ProcessId == currentProcessId)
                    {
                        parentProcessId = entry.ParentProcessId;
                        break;
                    }
                } while (Process32Next(snapshot, ref entry));
            }
            if (parentProcessId == 0) return false;
            using (Process parent = Process.GetProcessById((int)parentProcessId))
            {
                if (!String.Equals(parent.ProcessName, "Bockis-eDEX Desktop UI", StringComparison.OrdinalIgnoreCase)) return false;
                try
                {
                    string executable = parent.MainModule.FileName;
                    if (!String.Equals(Path.GetFileName(executable), "Bockis-eDEX Desktop UI.exe", StringComparison.OrdinalIgnoreCase)) return true;
                    installPath = Path.GetDirectoryName(executable);
                }
                catch
                {
                    installPath = "";
                }
                return true;
            }
        }
        catch
        {
            return false;
        }
        finally
        {
            CloseHandle(snapshot);
        }
    }

    private static bool IsAdministrator()
    {
        using (WindowsIdentity identity = WindowsIdentity.GetCurrent())
        {
            return new WindowsPrincipal(identity).IsInRole(WindowsBuiltInRole.Administrator);
        }
    }

    private static int RelaunchElevated(bool silent, bool updateInstall, string installPath)
    {
        List<string> arguments = new List<string>();
        if (silent) arguments.Add("/S");
        if (updateInstall)
        {
            string encodedPath = Convert.ToBase64String(Encoding.Unicode.GetBytes(installPath));
            arguments.Add(UpdatePathPrefix + encodedPath);
        }
        try
        {
            Process.Start(new ProcessStartInfo
            {
                FileName = Assembly.GetExecutingAssembly().Location,
                Arguments = String.Join(" ", arguments.ToArray()),
                UseShellExecute = true,
                Verb = "runas",
                WorkingDirectory = Path.GetTempPath()
            });
            return 0;
        }
        catch (Win32Exception error)
        {
            WriteLine("  [FAIL] Administratorrechte wurden nicht erteilt: " + error.Message, ConsoleColor.Red);
            if (updateInstall) RestartExistingApp(installPath);
            return 1;
        }
        catch (InvalidOperationException error)
        {
            WriteLine("  [FAIL] Der Installer konnte nicht erhöht gestartet werden: " + error.Message, ConsoleColor.Red);
            if (updateInstall) RestartExistingApp(installPath);
            return 1;
        }
    }

    [STAThread]
    private static int Main(string[] args)
    {
        bool silent = false;
        bool invalidUpdatePath = false;
        bool updateInstall = false;
        string updatePath = null;
        string parentInstallPath;
        bool launchedByBockis = TryGetParentInstallPath(out parentInstallPath);
        foreach (string argument in args)
        {
            if (string.Equals(argument, "/S", StringComparison.OrdinalIgnoreCase)
                || string.Equals(argument, "/silent", StringComparison.OrdinalIgnoreCase))
            {
                silent = true;
            }
            if (argument.StartsWith(UpdatePathPrefix, StringComparison.OrdinalIgnoreCase))
            {
                updateInstall = true;
                try
                {
                    updatePath = Encoding.Unicode.GetString(Convert.FromBase64String(argument.Substring(UpdatePathPrefix.Length)));
                }
                catch (FormatException)
                {
                    invalidUpdatePath = true;
                }
            }
        }
        if (!updateInstall && launchedByBockis)
        {
            updateInstall = true;
            updatePath = parentInstallPath;
            invalidUpdatePath = string.IsNullOrWhiteSpace(updatePath);
        }

        consoleAvailable = EnsureConsole();
        if (consoleAvailable)
        {
            try
            {
                Console.Title = "Bockis-eDEX :: TRON INSTALL TERMINAL";
                Console.ForegroundColor = ConsoleColor.DarkCyan;
                Console.BackgroundColor = ConsoleColor.Black;
                Console.Clear();
            }
            catch (IOException)
            {
                consoleAvailable = false;
            }
        }

        WriteLine("============================================================", ConsoleColor.Cyan);
        WriteLine("  B O C K I S - e D E X   D E S K T O P   U I", ConsoleColor.Cyan);
        WriteLine("  T R O N   I N S T A L L   T E R M I N A L", ConsoleColor.Cyan);
        WriteLine("============================================================", ConsoleColor.Cyan);
        WriteLine("", ConsoleColor.Gray);

        WriteSection("System initialization");
        Beep(440, 80);
        WriteLine("  [BOOT] Installation console online", ConsoleColor.DarkCyan);
        Beep(660, 80);
        WriteLine("  [CORE] Electron payload detected", ConsoleColor.DarkCyan);
        Beep(880, 110);
        WriteLine("  [LINK] NSIS installation channel ready", ConsoleColor.DarkCyan);
        WriteLine("  [INFO] Architecture: " + (Environment.Is64BitOperatingSystem ? "x64" : "x86"), ConsoleColor.DarkGray);
        WriteLine("  [INFO] .NET Framework CLR: " + Environment.Version, ConsoleColor.DarkGray);
        if (invalidUpdatePath)
        {
            WriteLine("  [FAIL] Update installation path is invalid.", ConsoleColor.Red);
            WaitForClose(silent);
            return 1;
        }

        string defaultPath = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Programs",
            "Bockis-eDEX Desktop UI");
        if (updateInstall)
        {
            if (string.IsNullOrWhiteSpace(updatePath)
                || !Directory.Exists(updatePath)
                || !File.Exists(Path.Combine(updatePath, "Bockis-eDEX Desktop UI.exe")))
            {
                WriteLine("  [FAIL] The existing BOCKIS installation could not be located. Setup stopped to avoid installing into a second directory.", ConsoleColor.Red);
                WaitForClose(silent);
                return 1;
            }
            defaultPath = updatePath;
        }
        else if (!launchedByBockis)
        {
            string workingDirectory = Environment.CurrentDirectory;
            if (File.Exists(Path.Combine(workingDirectory, "Bockis-eDEX Desktop UI.exe")))
            {
                updateInstall = true;
                defaultPath = workingDirectory;
            }
        }
        if (!IsAdministrator()) return RelaunchElevated(silent, updateInstall, defaultPath);

        SetupChoice choice = new SetupChoice { Path = defaultPath, LaunchAfter = updateInstall };
        if (!silent)
        {
            if (!ConfigureGraphically(choice))
            {
                WriteLine("  [ABORT] Installation cancelled by operator.", ConsoleColor.Yellow);
                if (updateInstall) RestartExistingApp(defaultPath);
                return 0;
            }
        }
        else
        {
            choice.Windhawk = false;
            WriteLine("  [AUTO] Optional Windhawk and mod installation skipped (no explicit selection)", ConsoleColor.DarkGray);
        }
        string installPath = choice.Path;
        bool installRainmeter = choice.Rainmeter;
        WriteSection("Configuration accepted");
        WriteLine("  [ OK ] Overlay notice accepted", ConsoleColor.DarkCyan);
        WriteLine("  [ OK ] Install path: " + installPath, ConsoleColor.DarkCyan);
        WriteLine("  [ OK ] Rainmeter: " + (installRainmeter ? "enabled" : "disabled"), ConsoleColor.DarkCyan);
        WriteLine("  [INFO] Bootstrap: " + Process.GetCurrentProcess().ProcessName + ".exe", ConsoleColor.DarkGray);

        string payloadPath = Path.Combine(Path.GetTempPath(), "Bockis-eDEX-Setup-Payload-" + Guid.NewGuid().ToString("N") + ".exe");
        string logPath = Path.Combine(Path.GetTempPath(), "Bockis-eDEX-Setup-" + DateTime.Now.ToString("yyyyMMdd-HHmmss") + ".log");
        try
        {
            WriteSection("Runtime diagnostics");
            RunDependencyScan(silent);
            using (Stream source = Assembly.GetExecutingAssembly().GetManifestResourceStream(PayloadResource))
            {
                if (source == null) throw new InvalidOperationException("TRON payload resource is missing.");
                using (FileStream target = File.Create(payloadPath)) source.CopyTo(target);
            }

            WriteSection("Installation channel");
            WriteLine("  [LOAD] Installer payload extracted", ConsoleColor.Cyan);
            WriteLine("  [PROC] Phase 1/4: Installation channel prepared", ConsoleColor.Cyan);
            WriteLine("  [PROC] Phase 2/4: Electron application files are being installed", ConsoleColor.Cyan);
            WriteLine("", ConsoleColor.Gray);

            Environment.SetEnvironmentVariable("EDEX_INSTALL_RAINMETER", installRainmeter ? "1" : "0");
            Environment.SetEnvironmentVariable("EDEX_INSTALL_WINDHAWK", choice.Windhawk ? "1" : "0");
            Environment.SetEnvironmentVariable("EDEX_WINDHAWK_CHANNEL", choice.WindhawkChannel);
            Environment.SetEnvironmentVariable("EDEX_WINDHAWK_UPGRADE_APPROVED", choice.WindhawkBetaUpgradeApproved ? "1" : "0");
            Environment.SetEnvironmentVariable("EDEX_WINDHAWK_SILENT", choice.WindhawkSilent ? "1" : "0");
            Environment.SetEnvironmentVariable("EDEX_WINDHAWK_EXE", FindWindhawkExecutable() ?? "");
            Environment.SetEnvironmentVariable("EDEX_CREATE_DESKTOP_SHORTCUT", choice.DesktopShortcut ? "1" : "0");
            Environment.SetEnvironmentVariable("EDEX_CREATE_STARTMENU_SHORTCUT", choice.StartMenuShortcut ? "1" : "0");

            using (Process installer = Process.Start(new ProcessStartInfo
            {
                FileName = payloadPath,
                // NSIS requires /D to be the final argument and parses the
                // unquoted value itself, including paths containing spaces.
                Arguments = "/S /LOG=\"" + logPath + "\" /D=" + installPath,
                UseShellExecute = false,
                CreateNoWindow = true,
                WorkingDirectory = Path.GetTempPath()
            }))
            {
                string[] phases =
                {
                    "Phase 2/4: Electron application files are being installed",
                    "Phase 3/4: Shortcuts and configuration are being written",
                    "Phase 4/4: Finalizing installation"
                };
                DateTime started = DateTime.UtcNow;
                int phase = 0;
                DateTime nextStatus = started;
                long logOffset = 0;
                while (!installer.WaitForExit(200))
                {
                    logOffset = ShowNewLogLines(logPath, logOffset);
                    TimeSpan elapsed = DateTime.UtcNow - started;
                    int nextPhase = elapsed.TotalSeconds >= 12 ? 2 : elapsed.TotalSeconds >= 4 ? 1 : 0;
                    if (nextPhase != phase)
                    {
                        phase = nextPhase;
                        WriteLine("  [PROC] " + phases[phase], ConsoleColor.Cyan);
                    }
                    if (DateTime.UtcNow >= nextStatus)
                    {
                        WriteLine("  [STATE] " + phases[phase] + " | elapsed " + elapsed.ToString(@"mm\:ss"), ConsoleColor.DarkCyan);
                        nextStatus = DateTime.UtcNow.AddSeconds(1);
                    }
                }
                if (phase < 2)
                {
                    phase = 2;
                    WriteLine("  [PROC] " + phases[phase], ConsoleColor.Cyan);
                }
                logOffset = ShowNewLogLines(logPath, logOffset);
                WriteSection("Installation verification");
                WriteLine("  [PROC] Installation process finished", ConsoleColor.Cyan);
                string installedExe = Path.Combine(installPath, "Bockis-eDEX Desktop UI.exe");
                string installedHelper = Path.Combine(installPath, "resources", "hardware-monitor", "BockisHardwareMonitor.exe");
                string installedAsar = Path.Combine(installPath, "resources", "app.asar");
                if (installer.ExitCode != 0 || !File.Exists(installedExe) || !File.Exists(installedHelper) || !File.Exists(installedAsar))
                {
                    WriteLine("  [FAIL] Installation incomplete. NSIS exit code: " + installer.ExitCode, ConsoleColor.Red);
                    WriteLine("  [FAIL] Expected application file: " + installedExe, ConsoleColor.Red);
                    if (!File.Exists(installedHelper)) WriteLine("  [FAIL] Missing hardware helper: " + installedHelper, ConsoleColor.Red);
                    if (!File.Exists(installedAsar)) WriteLine("  [FAIL] Missing application resources: " + installedAsar, ConsoleColor.Red);
                    WriteLine("  [LOG ] Saved installer log: " + logPath, ConsoleColor.DarkYellow);
                    ShowLogTail(logPath);
                    if (updateInstall) RestartExistingApp(installPath);
                    WaitForClose(silent);
                    return installer.ExitCode != 0 ? installer.ExitCode : 1;
                }
                WriteLine("  [ OK ] Application verified: " + Path.GetFileName(installedExe), ConsoleColor.DarkCyan);
                WriteLine("  [ OK ] Payload size: " + FormatSize(new FileInfo(installedExe).Length), ConsoleColor.DarkCyan);
            }

            ReportPawnIO(silent);
            if (!silent)
            {
                if (choice.Windhawk && choice.WindhawkChannel == "beta" && !HasCompatibleWindhawkCli(FindWindhawkExecutable()))
                    WriteLine("  [WARN] " + InstallerLanguage.T("installer.windhawk.checkfailed"), ConsoleColor.DarkYellow);
                if (choice.WindhawkTray)
                {
                    string windhawkExecutable = FindWindhawkExecutable();
                    if (!string.IsNullOrEmpty(windhawkExecutable))
                    {
                        try
                        {
                            Process.Start(new ProcessStartInfo {
                                FileName = windhawkExecutable,
                                Arguments = "-tray-only",
                                UseShellExecute = true
                            });
                        }
                        catch (Exception error)
                        {
                            WriteLine("  [WARN] Windhawk konnte nicht im Hintergrund gestartet werden: " + error.Message, ConsoleColor.DarkYellow);
                        }
                    }
                    else WriteLine("  [WARN] Windhawk-Programmdatei nicht gefunden; Hintergrundstart übersprungen.", ConsoleColor.DarkYellow);
                }
                if (choice.ExplorerPage) OpenModPage("https://windhawk.net/mods/windows-11-file-explorer-styler");
                if (choice.TaskbarPage) OpenModPage("https://windhawk.net/mods/windows-11-taskbar-styler");
                if (choice.StartPage) OpenModPage("https://windhawk.net/mods/windows-11-start-menu-styler");
                if (choice.LaunchAfter)
                {
                    try { Process.Start(new ProcessStartInfo { FileName = Path.Combine(installPath, "Bockis-eDEX Desktop UI.exe"), UseShellExecute = true }); }
                    catch (Exception error) { WriteLine("  [WARN] eDEX konnte nicht gestartet werden: " + error.Message, ConsoleColor.DarkYellow); }
                }
            }
            WriteSection("System ready");
            Beep(660, 80);
            WriteLine("  [DONE] Bockis-eDEX installation complete", ConsoleColor.Cyan);
            WriteLine("  [LOG ] Installer log: " + logPath, ConsoleColor.DarkGray);
            WaitForClose(silent);
            return 0;
        }
        catch (Exception error)
        {
            WriteLine("  [FAIL] " + error.Message, ConsoleColor.Red);
            WriteLine("  [LOG ] Installer log: " + logPath, ConsoleColor.DarkYellow);
            ShowLogTail(logPath);
            if (updateInstall) RestartExistingApp(installPath);
            WaitForClose(silent);
            return 1;
        }
        finally
        {
            try { if (File.Exists(payloadPath)) File.Delete(payloadPath); } catch { }
        }
    }

    private static void ShowLogTail(string logPath)
    {
        try
        {
            if (!File.Exists(logPath)) return;
            string[] lines = File.ReadAllLines(logPath);
            int start = Math.Max(0, lines.Length - 12);
            for (int index = start; index < lines.Length; index++)
            {
                WriteLine("  [LOG ] " + lines[index], ConsoleColor.DarkGray);
            }
        }
        catch (Exception error)
        {
            WriteLine("  [LOG ] Unable to read installer log: " + error.Message, ConsoleColor.DarkYellow);
        }
    }

    private const string VcDownloadUrl = "https://aka.ms/vc14/vc_redist.x64.exe";

    private static bool HasVcRuntime(string systemDirectory)
    {
        return File.Exists(Path.Combine(systemDirectory, "VCRUNTIME140.dll"))
            && File.Exists(Path.Combine(systemDirectory, "VCRUNTIME140_1.dll"))
            && File.Exists(Path.Combine(systemDirectory, "MSVCP140.dll"));
    }

    private static void RunDependencyScan(bool silent)
    {
        WriteLine("  [SCAN] Checking Windows runtime dependencies", ConsoleColor.Cyan);
        if (!Environment.Is64BitOperatingSystem)
            throw new InvalidOperationException("64-bit Windows is required.");
        int build = GetWindowsBuildNumber();
        if (build < 17763)
            throw new InvalidOperationException("Windows build " + build + " is below the ConPTY baseline (17763). Update Windows first.");
        WriteLine("  [DEP ] 64-bit Windows, build " + build, ConsoleColor.DarkCyan);
        WriteLine("  [DEP ] Electron and self-contained .NET 8 hardware helper bundled. No Node.js, npm, .NET SDK or C++ build tools required.", ConsoleColor.DarkCyan);
        string systemDirectory = Environment.GetFolderPath(Environment.SpecialFolder.System);
        string powershell = Path.Combine(systemDirectory, "WindowsPowerShell", "v1.0", "powershell.exe");
        bool hasPowerShell = File.Exists(powershell);
        WriteLine(hasPowerShell ? "  [DEP ] Windows PowerShell detected" : "  [WARN] Windows PowerShell missing. Some BOCKIS system functions may be limited.", hasPowerShell ? ConsoleColor.DarkCyan : ConsoleColor.DarkYellow);
        if (HasVcRuntime(systemDirectory))
        {
            WriteLine("  [DEP ] Microsoft Visual C++ runtime DLLs detected", ConsoleColor.DarkCyan);
            return;
        }
        WriteLine("  [WARN] Microsoft Visual C++ x64 runtime is missing", ConsoleColor.DarkYellow);
        WriteLine("  [INFO] Official download: " + VcDownloadUrl, ConsoleColor.Cyan);
        if (silent)
            throw new InvalidOperationException("Visual C++ runtime missing. Silent setup does not download prerequisites without consent. Install it first: " + VcDownloadUrl);
        if (!hasPowerShell)
            throw new InvalidOperationException("Windows PowerShell is unavailable. Install Microsoft Visual C++ x64 manually: " + VcDownloadUrl);
        if (MessageBox.Show(
            "Microsoft Visual C++ x64 fehlt. Jetzt direkt von Microsoft herunterladen, die digitale Signatur prüfen und installieren? Ohne diese Laufzeit kann BOCKIS nicht zuverlässig starten.",
            "BOCKIS Setup", MessageBoxButtons.YesNo, MessageBoxIcon.Question,
            MessageBoxDefaultButton.Button2) != DialogResult.Yes)
            throw new InvalidOperationException("Visual C++ runtime installation declined. Setup has not installed BOCKIS. Manual download: " + VcDownloadUrl);
        // Use the system PowerShell, not a potentially untrusted PATH entry.
        // Require a valid Microsoft Authenticode signature on the official download.
        string script = "$ErrorActionPreference='Stop'; " +
            "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; " +
            "$dir=Join-Path ([Environment]::GetFolderPath('CommonApplicationData')) ('Bockis-vcredist-'+[Guid]::NewGuid().ToString('N')); " +
            "$acl=[Security.AccessControl.DirectorySecurity]::new(); $acl.SetAccessRuleProtection($true,$false); " +
            "foreach($sid in @('S-1-5-32-544','S-1-5-18')) { $identity=[Security.Principal.SecurityIdentifier]::new($sid); " +
            "$rule=[Security.AccessControl.FileSystemAccessRule]::new($identity,[Security.AccessControl.FileSystemRights]::FullControl,([Security.AccessControl.InheritanceFlags]::ContainerInherit -bor [Security.AccessControl.InheritanceFlags]::ObjectInherit),[Security.AccessControl.PropagationFlags]::None,[Security.AccessControl.AccessControlType]::Allow); $acl.AddAccessRule($rule) }; " +
            "[void][IO.Directory]::CreateDirectory($dir,$acl); $file=Join-Path $dir 'vc_redist.x64.exe'; " +
            "try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 120 -Uri '" + VcDownloadUrl + "' -OutFile $file; " +
            "$sig=Get-AuthenticodeSignature -LiteralPath $file; " +
            "if ($sig.Status -ne 'Valid' -or !$sig.SignerCertificate -or $sig.SignerCertificate.Subject -notmatch '(^|,\\s*)O=Microsoft Corporation(,|$)') { throw 'Microsoft Authenticode signature verification failed.' }; " +
            "$p=Start-Process -FilePath $file -ArgumentList '/install','/quiet','/norestart' -Wait -PassThru; exit $p.ExitCode " +
            "} finally { Remove-Item -LiteralPath $dir -Recurse -Force -ErrorAction SilentlyContinue }";
        string encoded = Convert.ToBase64String(Encoding.Unicode.GetBytes(script));
        WriteLine("  [DEP ] Downloading and verifying Microsoft VC++ x64 runtime", ConsoleColor.Cyan);
        int exitCode = RunDependencyInstaller(powershell, "-NoProfile -NonInteractive -EncodedCommand " + encoded);
        if (exitCode == 3010 || exitCode == 1641)
            throw new InvalidOperationException("Visual C++ runtime requires a Windows restart. Restart Windows and run BOCKIS Setup again.");
        if ((exitCode != 0 && exitCode != 1638) || !HasVcRuntime(systemDirectory))
            throw new InvalidOperationException("Visual C++ installation could not be verified (exit " + exitCode + "). Install manually: " + VcDownloadUrl);
        WriteLine("  [ OK ] Microsoft Visual C++ runtime verified", ConsoleColor.DarkCyan);
    }

    private static void ReportPawnIO(bool silent)
    {
        string status = "unknown";
        try
        {
            using (ServiceController service = new ServiceController("PawnIO")) status = service.Status.ToString();
        }
        catch (InvalidOperationException) { status = "not-found or unavailable"; }
        catch (Exception error) { WriteLine("  [WARN] PawnIO service query: " + error.Message, ConsoleColor.DarkYellow); }
        bool running = string.Equals(status, "Running", StringComparison.OrdinalIgnoreCase);
        WriteLine("  [DEP ] Optional PawnIO service: " + status, running ? ConsoleColor.DarkCyan : ConsoleColor.DarkYellow);
        if (running) return;
        WriteLine("  [WARN] CPU/mainboard/storage sensors may be limited. No kernel driver is installed automatically.", ConsoleColor.DarkYellow);
        if (!silent && MessageBox.Show("PawnIO läuft nicht oder wurde nicht erkannt. Einige Hardware-Temperaturen können fehlen. Möchtest du die offizielle Downloadseite öffnen? BOCKIS installiert keine Kernel-Treiber automatisch.", "BOCKIS Setup", MessageBoxButtons.YesNo, MessageBoxIcon.Information, MessageBoxDefaultButton.Button2) == DialogResult.Yes)
            OpenModPage("https://github.com/namazso/PawnIO/releases");
    }

    private static int GetWindowsBuildNumber()
    {
        try
        {
            using (RegistryKey key = Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Windows NT\CurrentVersion"))
            {
                if (key != null)
                {
                    string value = key.GetValue("CurrentBuildNumber") as string;
                    int build;
                    if (int.TryParse(value, out build)) return build;
                }
            }
        }
        catch
        {
            // Fall back to the process-reported version when registry access is restricted.
        }
        return Environment.OSVersion.Version.Build;
    }

    private static int RunDependencyInstaller(string executable, string arguments)
    {
        using (Process process = Process.Start(new ProcessStartInfo
        {
            FileName = executable,
            Arguments = arguments,
            UseShellExecute = false,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            CreateNoWindow = true
        }))
        {
            process.OutputDataReceived += (_, eventArgs) =>
            {
                if (!string.IsNullOrWhiteSpace(eventArgs.Data)) WriteLine("  [DEP ] " + eventArgs.Data, ConsoleColor.DarkGray);
            };
            process.ErrorDataReceived += (_, eventArgs) =>
            {
                if (!string.IsNullOrWhiteSpace(eventArgs.Data)) WriteLine("  [DEP ] " + eventArgs.Data, ConsoleColor.DarkYellow);
            };
            process.BeginOutputReadLine();
            process.BeginErrorReadLine();
            process.WaitForExit();
            return process.ExitCode;
        }
    }

    private static long ShowNewLogLines(string logPath, long offset)
    {
        try
        {
            if (!File.Exists(logPath)) return offset;
            using (FileStream stream = new FileStream(logPath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
            {
                if (stream.Length < offset) offset = 0;
                stream.Seek(offset, SeekOrigin.Begin);
                using (StreamReader reader = new StreamReader(stream, Encoding.Default, false, 1024, true))
                {
                    string line;
                    while ((line = reader.ReadLine()) != null)
                    {
                        if (line.Trim().Length > 0)
                        {
                            WriteLine("  [NSIS] " + line, ConsoleColor.DarkGray);
                        }
                    }
                    return stream.Position;
                }
            }
        }
        catch
        {
            return offset;
        }
    }

    private static void WaitForClose(bool silent)
    {
        if (silent || !consoleAvailable) return;
        WriteLine("  Press any key to close this installation console.", ConsoleColor.DarkCyan);
        try { Console.ReadKey(true); }
        catch (IOException) { consoleAvailable = false; }
        catch (InvalidOperationException) { consoleAvailable = false; }
    }

}
