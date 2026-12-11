// Post-build steps for dist/AimTracker.exe:
// 1. Embed the icon generated from public/logo.svg by scripts/make-icon.js.
// 2. Mark the exe as a GUI-subsystem app so Windows doesn't pop up a console
//    (cmd) window when it's launched by double-click.
const fs = require("node:fs");
const path = require("node:path");

const distDir = path.join(__dirname, "..", "dist");
const exe = process.argv[2] || path.join(distDir, "AimTracker.exe");
const iconPath = process.argv[3] || path.join(distDir, "icon.ico");

let buffer = fs.readFileSync(exe);
buffer = embedIcon(buffer);
buffer = patchSubsystem(buffer);
writeWithRetry(exe, buffer);
console.log(`Wrote ${exe}`);

function embedIcon(image) {
  if (!fs.existsSync(iconPath)) {
    console.log(`Icon not found at ${iconPath}; keeping the default icon.`);
    return image;
  }
  // Loaded lazily so the rest of the script works if resedit isn't installed.
  const ResEdit = require("resedit");
  const executable = ResEdit.NtExecutable.from(image, { ignoreCert: true });
  const resources = ResEdit.NtExecutableResource.from(executable);
  const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(iconPath));
  const icons = iconFile.icons.map((item) => item.data);
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(resources.entries);
  const targets = groups.length ? groups : [{ id: 1, lang: 1033 }];
  for (const group of targets) {
    ResEdit.Resource.IconGroupEntry.replaceIconsForResource(resources.entries, group.id, group.lang, icons);
  }
  resources.outputResource(executable);
  console.log(`Embedded icon (${iconFile.icons.length} sizes) into ${path.basename(exe)}.`);
  return Buffer.from(executable.generate());
}

function patchSubsystem(image) {
  const patched = Buffer.from(image);

  // DOS stub: e_lfanew (offset 0x3C) points to the PE signature.
  const peOffset = patched.readUInt32LE(0x3c);
  const optionalHeader = peOffset + 4 + 20; // "PE\0\0" + COFF header
  const magic = patched.readUInt16LE(optionalHeader);

  // Subsystem field lives in the optional header at 0x44 (same for PE32/PE32+).
  // GUI=2, Console=3.
  const subsystemOffset = optionalHeader + 0x44;
  const subsystem = patched.readUInt16LE(subsystemOffset);

  const kind = magic === 0x20b ? "PE32+ (64-bit)" : magic === 0x10b ? "PE32 (32-bit)" : "unknown";
  console.log(`Entry: ${exe}`);
  console.log(`Magic: 0x${magic.toString(16).toUpperCase()} (${kind}), subsystem field @ ${subsystemOffset}`);
  console.log(`Current subsystem: ${subsystem} (${subsystem === 2 ? "WINDOWS_GUI" : subsystem === 3 ? "CONSOLE" : "other"})`);

  if (subsystem !== 2) {
    patched.writeUInt16LE(2, subsystemOffset);
    console.log("Patched subsystem to 2 (WINDOWS_GUI) — no console window will appear.");
  } else {
    console.log("Already a GUI app — nothing to do.");
  }
  return patched;
}

function sleep(ms) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }

function writeWithRetry(target, data) {
  let attempt = 0;
  while (true) {
    try {
      fs.writeFileSync(target, data);
      return;
    } catch (error) {
      attempt += 1;
      if (attempt >= 5 || !/EBUSY|EPERM|EACCES/.test(error.code)) throw error;
      console.log(`Write busy (${error.code}); retrying in ${attempt * 1000}ms…`);
      sleep(attempt * 1000);
    }
  }
}
