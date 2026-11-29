import { BrowserWindow, screen, shell } from 'electron';
import { ChildProcessWithoutNullStreams, execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { HubItem } from './store';

export interface StageDipRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface InstalledAppEntry {
  name: string;
  appId: string;
  target: string;
}

const PS_WORKER_SCRIPT = `
Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;

public class DockWin32 {
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
    [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);
    [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
    [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr hWnd, int X, int Y, int nWidth, int nHeight, bool bRepaint);
    [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr hWnd, uint uCmd);
    [DllImport("user32.dll")] public static extern IntPtr SetParent(IntPtr hWndChild, IntPtr hWndNewParent);
    [DllImport("user32.dll")] public static extern IntPtr GetParent(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr hWnd, int nIndex);
    [DllImport("user32.dll")] public static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);

    public const int SW_HIDE = 0;
    public const int SW_SHOW = 5;
    public const int SW_SHOWNA = 8;
    public const int SW_RESTORE = 9;
    public const int SW_MINIMIZE = 6;
    public const int GWL_STYLE = -16;
    public const int GWL_EXSTYLE = -20;
    public const int WS_CHILD = 0x40000000;
    public const int WS_POPUP = unchecked((int)0x80000000);
    public const int WS_CAPTION = 0x00C00000;
    public const int WS_THICKFRAME = 0x00040000;
    public const int WS_MINIMIZEBOX = 0x00020000;
    public const int WS_MAXIMIZEBOX = 0x00010000;
    public const int WS_SYSMENU = 0x00080000;
    public const int WS_EX_TOOLWINDOW = 0x00000080;
    public const uint SWP_FRAMECHANGED = 0x0020;
    public const uint SWP_SHOWWINDOW = 0x0040;
    public const uint SWP_NOZORDER = 0x0004;
    public const uint SWP_NOACTIVATE = 0x0010;

    private static Dictionary<long, int> savedStyles = new Dictionary<long, int>();

    public static long FindWindowByHints(string procHint, string titleHint, long excludeHwnd) {
        long foundByProc = 0;
        long foundByTitle = 0;
        string pHint = (procHint ?? "").ToLowerInvariant();
        string tHint = (titleHint ?? "").ToLowerInvariant();

        EnumWindows((hWnd, lParam) => {
            if (hWnd.ToInt64() == excludeHwnd) return true;
            if (!IsWindowVisible(hWnd)) return true;
            int exStyle = GetWindowLong(hWnd, GWL_EXSTYLE);
            if ((exStyle & WS_EX_TOOLWINDOW) != 0) return true;
            if (GetWindow(hWnd, 4) != IntPtr.Zero) return true;

            int len = GetWindowTextLength(hWnd);
            if (len <= 0) return true;
            var sb = new StringBuilder(len + 1);
            GetWindowText(hWnd, sb, sb.Capacity);
            string title = sb.ToString();
            if (string.IsNullOrWhiteSpace(title)) return true;

            uint pid;
            GetWindowThreadProcessId(hWnd, out pid);
            string pname = "";
            try { pname = Process.GetProcessById((int)pid).ProcessName.ToLowerInvariant(); } catch {}
            if (pname == "electron" && title.ToLowerInvariant().Contains("omnihub")) return true;

            if (!string.IsNullOrEmpty(pHint) && pname.Contains(pHint)) {
                foundByProc = hWnd.ToInt64();
                return false;
            }
            if (foundByTitle == 0 && !string.IsNullOrEmpty(tHint) && title.ToLowerInvariant().Contains(tHint)) {
                foundByTitle = hWnd.ToInt64();
            }
            return true;
        }, IntPtr.Zero);

        return foundByProc != 0 ? foundByProc : foundByTitle;
    }

    // True Win32 SetParent borderless child embedding!
    public static bool EmbedChild(long hwndVal, long parentVal, int clientX, int clientY, int w, int h, int screenX, int screenY) {
        IntPtr hWnd = new IntPtr(hwndVal);
        IntPtr parent = new IntPtr(parentVal);
        if (!IsWindow(hWnd) || !IsWindow(parent)) return false;

        if (!savedStyles.ContainsKey(hwndVal)) {
            savedStyles[hwndVal] = GetWindowLong(hWnd, GWL_STYLE);
        }

        // First try true SetParent + borderless WS_CHILD
        IntPtr prevParent = SetParent(hWnd, parent);
        if (GetParent(hWnd) == parent) {
            int style = GetWindowLong(hWnd, GWL_STYLE);
            style &= ~(WS_CAPTION | WS_THICKFRAME | WS_MINIMIZEBOX | WS_MAXIMIZEBOX | WS_SYSMENU | WS_POPUP);
            style |= WS_CHILD;
            SetWindowLong(hWnd, GWL_STYLE, style);
            ShowWindow(hWnd, SW_SHOW);
            SetWindowPos(hWnd, IntPtr.Zero, clientX, clientY, w, h, SWP_FRAMECHANGED | SWP_SHOWWINDOW | SWP_NOZORDER);
            MoveWindow(hWnd, clientX, clientY, w, h, true);
            return true;
        }

        // Fallback for UWP / elevated windows that reject SetParent: screen alignment
        ShowWindow(hWnd, SW_RESTORE);
        SetWindowPos(hWnd, IntPtr.Zero, screenX, screenY, w, h, SWP_SHOWWINDOW);
        SetForegroundWindow(hWnd);
        return true;
    }

    public static bool ResizeChild(long hwndVal, long parentVal, int clientX, int clientY, int w, int h, int screenX, int screenY) {
        IntPtr hWnd = new IntPtr(hwndVal);
        IntPtr parent = new IntPtr(parentVal);
        if (!IsWindow(hWnd)) return false;
        if (GetParent(hWnd) == parent) {
            ShowWindow(hWnd, SW_SHOW);
            MoveWindow(hWnd, clientX, clientY, w, h, true);
            return true;
        }
        ShowWindow(hWnd, SW_SHOWNA);
        SetWindowPos(hWnd, IntPtr.Zero, screenX, screenY, w, h, SWP_SHOWWINDOW | SWP_NOACTIVATE);
        return true;
    }

    public static bool HideChild(long hwndVal, long parentVal) {
        IntPtr hWnd = new IntPtr(hwndVal);
        IntPtr parent = new IntPtr(parentVal);
        if (!IsWindow(hWnd)) return false;
        if (GetParent(hWnd) == parent) {
            ShowWindow(hWnd, SW_HIDE);
            return true;
        }
        ShowWindow(hWnd, SW_MINIMIZE);
        return true;
    }

    public static bool ReleaseWindow(long hwndVal) {
        IntPtr hWnd = new IntPtr(hwndVal);
        if (!IsWindow(hWnd)) return false;
        SetParent(hWnd, IntPtr.Zero);
        if (savedStyles.ContainsKey(hwndVal)) {
            SetWindowLong(hWnd, GWL_STYLE, savedStyles[hwndVal]);
            savedStyles.Remove(hwndVal);
        }
        ShowWindow(hWnd, SW_RESTORE);
        SetWindowPos(hWnd, IntPtr.Zero, 140, 90, 1180, 760, SWP_FRAMECHANGED | SWP_SHOWWINDOW);
        return true;
    }
}
"@

[Console]::Out.WriteLine('{"ready":true}')
[Console]::Out.Flush()

while (($line = [Console]::In.ReadLine()) -ne $null) {
    if ([string]::IsNullOrWhiteSpace($line)) { continue }
    try {
        $cmd = $line | ConvertFrom-Json
        $id = $cmd.id
        $res = @{ id = $id; ok = $true }
        switch ($cmd.action) {
            "find" {
                $h = [DockWin32]::FindWindowByHints($cmd.procHint, $cmd.titleHint, [int64]$cmd.excludeHwnd)
                $res.hwnd = $h
            }
            "isValid" {
                $res.valid = [DockWin32]::IsWindow([IntPtr][int64]$cmd.hwnd)
            }
            "embed" {
                $res.ok = [DockWin32]::EmbedChild([int64]$cmd.hwnd, [int64]$cmd.parentHwnd, [int]$cmd.cx, [int]$cmd.cy, [int]$cmd.w, [int]$cmd.h, [int]$cmd.sx, [int]$cmd.sy)
            }
            "resize" {
                $res.ok = [DockWin32]::ResizeChild([int64]$cmd.hwnd, [int64]$cmd.parentHwnd, [int]$cmd.cx, [int]$cmd.cy, [int]$cmd.w, [int]$cmd.h, [int]$cmd.sx, [int]$cmd.sy)
            }
            "hide" {
                $res.ok = [DockWin32]::HideChild([int64]$cmd.hwnd, [int64]$cmd.parentHwnd)
            }
            "release" {
                $res.ok = [DockWin32]::ReleaseWindow([int64]$cmd.hwnd)
            }
        }
        [Console]::Out.WriteLine(($res | ConvertTo-Json -Compress))
        [Console]::Out.Flush()
    } catch {
        $errRes = @{ id = 0; ok = $false; error = $_.Exception.Message }
        [Console]::Out.WriteLine(($errRes | ConvertTo-Json -Compress))
        [Console]::Out.Flush()
    }
}
`;

export class AppDockManager {
  private mainWindow: BrowserWindow;
  private worker: ChildProcessWithoutNullStreams | null = null;
  private readyPromise: Promise<void> | null = null;
  private reqId = 1;
  private pending = new Map<number, (res: Record<string, unknown>) => void>();

  private trackedHwnds = new Map<string, number>();
  private activeItemId: string | null = null;
  private lastStageDipRect: StageDipRect | null = null;

  constructor(mainWindow: BrowserWindow) {
    this.mainWindow = mainWindow;

    if (process.platform === 'win32') {
      this.startWorker();
      this.mainWindow.on('move', () => this.syncActivePosition());
      this.mainWindow.on('resize', () => this.syncActivePosition());
      this.mainWindow.on('maximize', () => setTimeout(() => this.syncActivePosition(), 60));
      this.mainWindow.on('unmaximize', () => setTimeout(() => this.syncActivePosition(), 60));
    }
  }

  private getOwnerHwnd(): number {
    if (this.mainWindow.isDestroyed()) return 0;
    const buf = this.mainWindow.getNativeWindowHandle();
    if (buf.length >= 8) {
      return Number(buf.readBigUInt64LE(0));
    }
    return buf.readUInt32LE(0);
  }

  private startWorker(): void {
    this.readyPromise = new Promise((resolve) => {
      const encoded = Buffer.from(PS_WORKER_SCRIPT, 'utf16le').toString('base64');
      this.worker = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
        { windowsHide: true }
      );

      const rl = readline.createInterface({ input: this.worker.stdout });
      rl.on('line', (line) => {
        try {
          const msg = JSON.parse(line) as Record<string, unknown>;
          if (msg.ready) {
            resolve();
            return;
          }
          const id = Number(msg.id);
          const cb = this.pending.get(id);
          if (cb) {
            this.pending.delete(id);
            cb(msg);
          }
        } catch {
          // ignore
        }
      });

      this.worker.on('exit', () => {
        this.worker = null;
        this.readyPromise = null;
      });
    });
  }

  private async send(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    if (process.platform !== 'win32') return { ok: false };
    if (!this.worker) this.startWorker();
    if (this.readyPromise) await this.readyPromise;
    if (!this.worker) return { ok: false };

    const id = this.reqId++;
    return new Promise((resolve) => {
      this.pending.set(id, resolve);
      this.worker!.stdin.write(JSON.stringify({ ...payload, id }) + '\n');
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          resolve({ ok: false, error: 'timeout' });
        }
      }, 4000);
    });
  }

  private toPhysicalCoords(dipRect: StageDipRect): {
    cx: number;
    cy: number;
    w: number;
    h: number;
    sx: number;
    sy: number;
  } {
    const contentBounds = this.mainWindow.getContentBounds();
    const display = screen.getDisplayMatching(contentBounds);
    const scale = display.scaleFactor || 1;

    const absDip = {
      x: Math.round(contentBounds.x + dipRect.x),
      y: Math.round(contentBounds.y + dipRect.y),
      width: Math.max(240, Math.round(dipRect.width)),
      height: Math.max(200, Math.round(dipRect.height)),
    };
    const physScreen = screen.dipToScreenRect(this.mainWindow, absDip);

    return {
      cx: Math.round(dipRect.x * scale),
      cy: Math.round(dipRect.y * scale),
      w: physScreen.width,
      h: physScreen.height,
      sx: physScreen.x,
      sy: physScreen.y,
    };
  }

  private getSearchHints(item: HubItem): { procHint: string; titleHint: string } {
    let procHint = '';
    if (!item.target.startsWith('shell:')) {
      procHint = path.basename(item.target, path.extname(item.target));
    }
    return {
      procHint,
      titleHint: item.name,
    };
  }

  async dockItem(
    item: HubItem,
    stageDipRect: StageDipRect
  ): Promise<{ ok: boolean; docked?: boolean; error?: string }> {
    if (process.platform !== 'win32') {
      const err = await shell.openPath(item.target);
      return err ? { ok: false, error: err } : { ok: true, docked: false };
    }

    if (this.activeItemId && this.activeItemId !== item.id) {
      await this.hideActive();
    }

    this.lastStageDipRect = stageDipRect;
    const parentHwnd = this.getOwnerHwnd();
    const { procHint, titleHint } = this.getSearchHints(item);

    let hwnd = this.trackedHwnds.get(item.id) || 0;
    if (hwnd) {
      const check = await this.send({ action: 'isValid', hwnd });
      if (!check.valid) {
        hwnd = 0;
        this.trackedHwnds.delete(item.id);
      }
    }

    if (!hwnd) {
      const found = await this.send({
        action: 'find',
        procHint,
        titleHint,
        excludeHwnd: parentHwnd,
      });
      hwnd = Number(found.hwnd || 0);
    }

    if (!hwnd) {
      try {
        if (item.target.startsWith('shell:')) {
          spawn('explorer.exe', [item.target], { detached: true, stdio: 'ignore' }).unref();
        } else {
          if (!fs.existsSync(item.target)) {
            return { ok: false, error: `找不到程序路径：${item.target}` };
          }
          const errMsg = await shell.openPath(item.target);
          if (errMsg) return { ok: false, error: errMsg };
        }
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err) };
      }

      for (let attempt = 0; attempt < 25; attempt++) {
        await new Promise((r) => setTimeout(r, 400));
        const found = await this.send({
          action: 'find',
          procHint,
          titleHint,
          excludeHwnd: parentHwnd,
        });
        hwnd = Number(found.hwnd || 0);
        if (hwnd) break;
      }
    }

    if (!hwnd) {
      return {
        ok: true,
        docked: false,
        error: '程序已启动，但暂未捕获到它的主窗口（可点击顶部「重新对齐」重试）。',
      };
    }

    this.trackedHwnds.set(item.id, hwnd);
    this.activeItemId = item.id;

    const coords = this.toPhysicalCoords(stageDipRect);
    await this.send({
      action: 'embed',
      hwnd,
      parentHwnd,
      ...coords,
    });

    return { ok: true, docked: true };
  }

  updateStageRect(stageDipRect: StageDipRect): void {
    this.lastStageDipRect = stageDipRect;
    this.syncActivePosition();
  }

  private syncActivePosition(): void {
    if (!this.activeItemId || !this.lastStageDipRect || this.mainWindow.isDestroyed()) return;
    if (this.mainWindow.isMinimized()) return;
    const hwnd = this.trackedHwnds.get(this.activeItemId);
    if (!hwnd) return;

    const coords = this.toPhysicalCoords(this.lastStageDipRect);
    this.send({
      action: 'resize',
      hwnd,
      parentHwnd: this.getOwnerHwnd(),
      ...coords,
    }).catch(() => {});
  }

  async hideActive(): Promise<void> {
    if (!this.activeItemId) return;
    const hwnd = this.trackedHwnds.get(this.activeItemId);
    this.activeItemId = null;
    if (hwnd) {
      await this.send({
        action: 'hide',
        hwnd,
        parentHwnd: this.getOwnerHwnd(),
      }).catch(() => {});
    }
  }

  async undockActive(): Promise<void> {
    if (!this.activeItemId) return;
    const hwnd = this.trackedHwnds.get(this.activeItemId);
    this.trackedHwnds.delete(this.activeItemId);
    this.activeItemId = null;
    if (hwnd) {
      await this.send({ action: 'release', hwnd }).catch(() => {});
    }
  }

  async releaseAll(): Promise<void> {
    for (const hwnd of this.trackedHwnds.values()) {
      await this.send({ action: 'release', hwnd }).catch(() => {});
    }
    this.trackedHwnds.clear();
    this.activeItemId = null;
    if (this.worker) {
      this.worker.kill();
      this.worker = null;
    }
  }

  static async scanInstalledApps(): Promise<InstalledAppEntry[]> {
    if (process.platform !== 'win32') return [];
    return new Promise((resolve) => {
      execFile(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; Get-StartApps | Sort-Object Name | ConvertTo-Json -Compress',
        ],
        { maxBuffer: 4 * 1024 * 1024, windowsHide: true },
        (err, stdout) => {
          if (err || !stdout.trim()) {
            resolve([]);
            return;
          }
          try {
            const parsed = JSON.parse(stdout) as
              | Array<{ Name: string; AppID: string }>
              | { Name: string; AppID: string };
            const list = Array.isArray(parsed) ? parsed : [parsed];
            const cleaned: InstalledAppEntry[] = list
              .filter((item) => item.Name && item.AppID)
              .map((item) => ({
                name: item.Name.trim(),
                appId: item.AppID.trim(),
                target: `shell:AppsFolder\\${item.AppID.trim()}`,
              }));
            resolve(cleaned);
          } catch {
            resolve([]);
          }
        }
      );
    });
  }
}
