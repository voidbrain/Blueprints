// `npm run app -- install <data-folder> | start | stop | uninstall`: the page as an installed app (app-install.ts).
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

import { APP_LABEL, APP_PORT, install, start, stop, uninstall, type AppOptions } from './app-install.ts';

const [command, data] = process.argv.slice(2);
const options: AppOptions = {
  repo: join(import.meta.dirname, '..'),
  home: homedir(),
  data: resolve(data ?? '.'),
  label: APP_LABEL,
  port: APP_PORT,
  node: process.execPath,
  run: (program, args, cwd) => {
    const { status, stdout } = spawnSync(program, args, { cwd, encoding: 'utf8' });
    return { status, stdout: stdout ?? '' };
  },
  patienceMs: 30_000,
};
const say = (text: string) => process.stdout.write(`${text}\n`);

try {
  if (command === 'install' && data) {
    const { version, running } = await install(options);
    say(
      `Blueprints ${version} is installed and ${running ? `runs on http://127.0.0.1:${APP_PORT}` : 'off, as before'}`,
    );
    say(`It serves ${options.data} in place`);
  } else if (command === 'start') {
    await start(options);
    say(`Blueprints runs on http://127.0.0.1:${APP_PORT}`);
  } else if (command === 'stop') {
    await stop(options);
    say('Blueprints is off');
  } else if (command === 'uninstall') {
    await uninstall(options);
    say('Blueprints is removed; the data folder is as it was');
  } else {
    process.stderr.write('usage: npm run app -- install <data-folder> | start | stop | uninstall\n');
    process.exitCode = 2;
  }
} catch (error) {
  process.stderr.write(`${(error as Error).message}\n`);
  process.exitCode = 1;
}
