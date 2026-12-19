import { cpSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const shouldInstall = process.argv.includes('--install');
const REQUIRED_ARTIFACTS = ['main.js', 'manifest.json'];
const OPTIONAL_ARTIFACTS = ['styles.css'];

function isCiEnvironment() {
	return process.env.CI === 'true' || process.env.GITHUB_ACTIONS === 'true';
}

function resolveObsidianCommand() {
	if (process.platform === 'win32') {
		const executable = Bun.which('obsidian');
		if (executable && path.basename(executable).toLowerCase() === 'obsidian.exe') {
			const cli = path.join(path.dirname(executable), 'Obsidian.com');
			if (existsSync(cli)) return cli;
		}
	}
	return 'obsidian';
}

function obsidianInvocation(args: string[]) {
	const obsidianCommand = resolveObsidianCommand();
	if (obsidianCommand === 'obsidian') {
		return { file: obsidianCommand, args, env: process.env };
	}

	// Bun 1.3.14 cannot spawn .com files directly, even by absolute path.
	// Use Windows PowerShell 5.1 (powershell.exe), included with Windows through 26H2,
	// so contributors don't need to install PowerShell 7 (pwsh.exe).
	// Microsoft deprecated 5.1 (KB5137172). When it stops shipping by default,
	// revisit the command below: PowerShell 7 uses a different executable.
	return {
		file: 'powershell.exe',
		args: [
			'-NoProfile',
			'-NonInteractive',
			'-Command',
			'[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false); ' +
				'$cliArgs = ConvertFrom-Json -InputObject $env:OBSIDIAN_CLI_ARGS; ' +
				'& $env:OBSIDIAN_CLI_PATH @cliArgs; exit $LASTEXITCODE',
		],
		env: {
			...process.env,
			OBSIDIAN_CLI_PATH: obsidianCommand,
			OBSIDIAN_CLI_ARGS: JSON.stringify(args),
		},
	};
}

function hasObsidianCli() {
	const invocation = obsidianInvocation(['version']);
	const result = spawnSync(invocation.file, invocation.args, {
		env: invocation.env,
		windowsHide: true,
		encoding: 'utf8',
		stdio: ['ignore', 'pipe', 'pipe'],
	});

	if (result.error === undefined) {
		return true;
	}

	if (result.error.code === 'ENOENT') {
		return false;
	}

	throw result.error;
}

function runObsidianCommand(args: string[]) {
	const invocation = obsidianInvocation(args);
	return execFileSync(invocation.file, invocation.args, {
		env: invocation.env,
		windowsHide: true,
		encoding: 'utf8',
		stdio: ['ignore', 'pipe', 'pipe'],
	}).trim();
}

function getInstalledPluginIds() {
	const result = runObsidianCommand(['plugins']);
	return result
		.split('\n')
		.map((line) => line.trim())
		.filter(Boolean);
}

if (isCiEnvironment()) {
	console.log('[obsidian-sync] Skipping local vault sync in CI.');
	process.exit(0);
}

if (!hasObsidianCli()) {
	console.log('[obsidian-sync] Skipping local vault sync because obsidian CLI is unavailable.');
	process.exit(0);
}

const manifest = JSON.parse(readFileSync('manifest.json', 'utf8'));
const pluginId = manifest.id;

if (!pluginId) {
	throw new Error('[obsidian-sync] manifest.json is missing an id.');
}

if (!shouldInstall) {
	const installedPluginIds = getInstalledPluginIds();
	if (!installedPluginIds.includes(pluginId)) {
		console.log(
			`[obsidian-sync] Plugin ${pluginId} is not installed in the current vault; skipping sync.`,
		);
		process.exit(0);
	}
}

const vaultPath = runObsidianCommand(['vault', 'info=path']);

if (!vaultPath) {
	throw new Error('[obsidian-sync] Unable to resolve the current vault path.');
}

const pluginDir = path.join(vaultPath, '.obsidian', 'plugins', pluginId);
mkdirSync(pluginDir, { recursive: true });

for (const fileName of REQUIRED_ARTIFACTS) {
	if (!existsSync(fileName)) {
		throw new Error(`[obsidian-sync] Missing build artifact: ${fileName}.`);
	}

	cpSync(fileName, path.join(pluginDir, fileName));
}

for (const fileName of OPTIONAL_ARTIFACTS) {
	if (!existsSync(fileName)) {
		continue;
	}

	cpSync(fileName, path.join(pluginDir, fileName));
}

if (shouldInstall) {
	runObsidianCommand(['plugin:enable', `id=${pluginId}`]);
}

runObsidianCommand(['plugin:reload', `id=${pluginId}`]);

if (shouldInstall) {
	console.log(`[obsidian-sync] Installed plugin ${pluginId} into ${pluginDir} and reloaded it.`);
} else {
	console.log(`[obsidian-sync] Synced plugin ${pluginId} to ${pluginDir} and reloaded it.`);
}
