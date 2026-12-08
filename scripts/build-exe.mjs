import { mkdir, mkdtemp, realpath, rename, rm } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Arch, build, Platform } from 'electron-builder';

const projectDir = dirname(dirname(fileURLToPath(import.meta.url)));
const output = join(projectDir, 'out');
await mkdir(output, { recursive: true });
const resolvedOutput = await realpath(output);
if (relative(await realpath(projectDir), resolvedOutput) !== 'out') {
  throw new Error('The portable build output must be inside the project at out/.');
}
const staging = await mkdtemp(join(resolvedOutput, '.build-'));
const executable = 'CuriousDisplay.exe';
const previewIcon = process.env.CURIOUSDISPLAY_PREVIEW_ICON;
const iconPath = previewIcon ? resolve(projectDir, previewIcon) : undefined;

try {
  await build({
    projectDir,
    targets: Platform.WINDOWS.createTarget(['portable'], Arch.x64),
    config: {
      directories: { output: staging },
      ...(iconPath && {
        win: { icon: iconPath },
        extraResources: [{ from: iconPath, to: 'preview-icon.ico' }],
      }),
    },
    publish: 'never',
  });
  await rename(join(staging, executable), join(resolvedOutput, executable));
} finally {
  await rm(staging, { recursive: true, force: true });
}
