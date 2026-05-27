using System;
using System.Runtime.InteropServices;
using System.Collections.Generic;
using System.Text;

class IRacingReader {
    const string MAP_NAME = "Local\\IRSDKMemMapFileName";
    const int VAR_HEADER_SIZE = 144;
    const uint FILE_MAP_READ = 0x0004;

    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Auto)]
    static extern IntPtr OpenFileMapping(uint dwDesiredAccess, bool bInheritHandle, string lpName);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern IntPtr MapViewOfFile(IntPtr hFileMappingObject, uint dwDesiredAccess, uint dwFileOffsetHigh, uint dwFileOffsetLow, UIntPtr dwNumberOfBytesToMap);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool UnmapViewOfFile(IntPtr lpBaseAddress);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool CloseHandle(IntPtr hObject);

    static IntPtr basePtr;
    static int bufOffset;
    static Dictionary<string, int[]> vars = new Dictionary<string, int[]>();

    static int ReadInt(int offset) {
        return Marshal.ReadInt32(basePtr, offset);
    }
    static float ReadFloat(int offset) {
        byte[] b = new byte[4];
        Marshal.Copy(IntPtr.Add(basePtr, offset), b, 0, 4);
        return BitConverter.ToSingle(b, 0);
    }
    static byte[] ReadBytes(int offset, int len) {
        byte[] b = new byte[len];
        Marshal.Copy(IntPtr.Add(basePtr, offset), b, 0, len);
        return b;
    }

    static float RF(string n) {
        int[] v; if (!vars.TryGetValue(n, out v)) return 0f;
        return ReadFloat(bufOffset + v[1]);
    }
    static int RI(string n) {
        int[] v; if (!vars.TryGetValue(n, out v)) return 0;
        return ReadInt(bufOffset + v[1]);
    }
    static float RFI(string n, int i) {
        int[] v; if (!vars.TryGetValue(n, out v)) return 0f;
        return ReadFloat(bufOffset + v[1] + i * 4);
    }
    static int RII(string n, int i) {
        int[] v; if (!vars.TryGetValue(n, out v)) return 0;
        return ReadInt(bufOffset + v[1] + i * 4);
    }

    static void Main() {
        IntPtr handle = IntPtr.Zero;
        try {
            handle = OpenFileMapping(FILE_MAP_READ, false, MAP_NAME);
            if (handle == IntPtr.Zero) {
                int err = Marshal.GetLastWin32Error();
                Console.WriteLine("{\"connected\":false,\"error\":\"OpenFileMapping failed code " + err + "\"}");
                return;
            }

            basePtr = MapViewOfFile(handle, FILE_MAP_READ, 0, 0, UIntPtr.Zero);
            if (basePtr == IntPtr.Zero) {
                int err = Marshal.GetLastWin32Error();
                Console.WriteLine("{\"connected\":false,\"error\":\"MapViewOfFile failed code " + err + "\"}");
                CloseHandle(handle);
                return;
            }

            int status = ReadInt(4);
            if (status == 0) {
                Console.WriteLine("{\"connected\":false}");
                UnmapViewOfFile(basePtr); CloseHandle(handle);
                return;
            }

            int numVars         = ReadInt(24);
            int varHeaderOffset = ReadInt(28);
            bufOffset           = ReadInt(52);

            for (int i = 0; i < numVars; i++) {
                int b = varHeaderOffset + i * VAR_HEADER_SIZE;
                int type   = ReadInt(b);
                int offset = ReadInt(b + 4);
                int count  = ReadInt(b + 8);
                byte[] nb = ReadBytes(b + 16, 32);
                string name = Encoding.ASCII.GetString(nb).TrimEnd('\0');
                if (name.Length > 0) vars[name] = new int[]{ type, offset, count };
            }

            float fuelLevel = RF("FuelLevel");
            float fuelPerHr = RF("FuelUsePerHour");
            float lastLap   = RF("LapLastLapTime");
            float timeRem   = RF("SessionTimeRemain");
            int   lap       = RI("Lap");
            int   pos       = RI("PlayerCarPosition");
            int   pidx      = RI("PlayerCarIdx");

            int cnt = 0;
            int[] pv; if (vars.TryGetValue("CarIdxPosition", out pv)) cnt = pv[2];

            var sbPos = new StringBuilder();
            var sbPct = new StringBuilder();
            var sbLap = new StringBuilder();
            for (int i = 0; i < cnt; i++) {
                if (i > 0) { sbPos.Append(','); sbPct.Append(','); sbLap.Append(','); }
                sbPos.Append(RII("CarIdxPosition", i));
                sbPct.Append(RFI("CarIdxLapDistPct", i).ToString("F4", System.Globalization.CultureInfo.InvariantCulture));
                sbLap.Append(RII("CarIdxLap", i));
            }

            UnmapViewOfFile(basePtr);
            CloseHandle(handle);

            Console.WriteLine(string.Format(
                System.Globalization.CultureInfo.InvariantCulture,
                "{{\"connected\":true,\"FuelLevel\":{0:F2},\"FuelUsePerHour\":{1:F4},\"LapLastLapTime\":{2:F4},\"SessionTimeRemain\":{3:F1},\"Lap\":{4},\"PlayerCarPosition\":{5},\"PlayerCarIdx\":{6},\"CarIdxPosition\":[{7}],\"CarIdxLapDistPct\":[{8}],\"CarIdxLap\":[{9}]}}",
                fuelLevel, fuelPerHr, lastLap, timeRem, lap, pos, pidx,
                sbPos, sbPct, sbLap
            ));
        } catch (Exception ex) {
            Console.WriteLine("{\"connected\":false,\"error\":\"" + ex.Message.Replace("\"","'").Replace("\r","").Replace("\n"," ") + "\"}");
            try { if (basePtr != IntPtr.Zero) UnmapViewOfFile(basePtr); } catch {}
            try { if (handle  != IntPtr.Zero) CloseHandle(handle); } catch {}
        }
    }
}
