import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
	parsePluginHeader,
	getPluginData,
	findPluginEntry,
} from '../src/index.js';

const SAMPLE = `<?php
/**
 * Plugin Name:  My Plugin
 * Plugin URI: https://storepress.com/plugin-name
 * Description:  This is Sample Plugin
 * Author: StorePress
 * Author URI: https://storepress.com/
 * Version: 1.0.0
 * License: GPL2+
 * License URI: https://www.gnu.org/licenses/gpl-2.0.txt
 * Text Domain: my-plugin
 */
`;

test( 'parses standard plugin header', () => {
	const data = parsePluginHeader( SAMPLE );
	assert.equal( data.Name, 'My Plugin' );
	assert.equal( data.Version, '1.0.0' );
	assert.equal( data.TextDomain, 'my-plugin' );
	assert.equal( data.Author, 'StorePress' );
	assert.equal( data.AuthorURI, 'https://storepress.com/' );
	assert.equal( data.License, 'GPL2+' );
} );

test( 'missing fields return empty string', () => {
	const data = parsePluginHeader( SAMPLE );
	assert.equal( data.Network, '' );
	assert.equal( data.RequiresPHP, '' );
} );

test( 'handles CRLF line endings', () => {
	const crlf = SAMPLE.replace( /\n/g, '\r\n' );
	const data = parsePluginHeader( crlf );
	assert.equal( data.Version, '1.0.0' );
} );

test( 'strips BOM', () => {
	const data = parsePluginHeader( '\uFEFF' + SAMPLE );
	assert.equal( data.Name, 'My Plugin' );
} );

test( 'Site Wide Only -> Network fallback', () => {
	const data = parsePluginHeader(
		`<?php\n/*\nPlugin Name: X\nSite Wide Only: true\n*/`
	);
	assert.equal( data.Network, 'true' );
} );

test( 'header below 8KB is ignored', () => {
	const padding = '// '.repeat( 3000 ) + '\n';
	const buried = `<?php\n${ padding }/*\nPlugin Name: Buried\nVersion: 9.9.9\n*/`;
	const data = parsePluginHeader( buried );
	assert.equal( data.Name, '' );
	assert.equal( data.Version, '' );
} );

test( 'custom header map', () => {
	const theme = `<?php\n/*\nTheme Name: My Theme\nTemplate: parent\n*/`;
	const data = parsePluginHeader( theme, {
		headers: { Name: 'Theme Name', Template: 'Template' },
	} );
	assert.equal( data.Name, 'My Theme' );
	assert.equal( data.Template, 'parent' );
} );

test( 'findPluginEntry prefers dir-name match', async () => {
	const dir = await mkdtemp( join( tmpdir(), 'wpph-' ) );
	try {
		const subdir = join( dir, 'my-plugin' );
		await import( 'node:fs/promises' ).then( ( fs ) =>
			fs.mkdir( subdir )
		);
		await writeFile(
			join( subdir, 'helper.php' ),
			`<?php\n/* Plugin Name: Helper */`
		);
		await writeFile(
			join( subdir, 'my-plugin.php' ),
			`<?php\n/* Plugin Name: Main */`
		);
		const found = await findPluginEntry( subdir );
		assert.ok( found.endsWith( 'my-plugin.php' ) );
		const data = await getPluginData( found );
		assert.equal( data.Name, 'Main' );
	} finally {
		await rm( dir, { recursive: true, force: true } );
	}
} );

test( 'findPluginEntry skips files without Plugin Name', async () => {
	const dir = await mkdtemp( join( tmpdir(), 'wpph-' ) );
	try {
		await writeFile(
			join( dir, 'index.php' ),
			`<?php // silence is golden`
		);
		await writeFile(
			join( dir, 'uninstall.php' ),
			`<?php // cleanup`
		);
		await writeFile(
			join( dir, 'plugin.php' ),
			`<?php\n/* Plugin Name: Real */`
		);
		const found = await findPluginEntry( dir );
		assert.ok( found.endsWith( 'plugin.php' ) );
	} finally {
		await rm( dir, { recursive: true, force: true } );
	}
} );

test( 'findPluginEntry returns null when no plugin file present', async () => {
	const dir = await mkdtemp( join( tmpdir(), 'wpph-' ) );
	try {
		await writeFile( join( dir, 'index.php' ), `<?php` );
		const found = await findPluginEntry( dir );
		assert.equal( found, null );
	} finally {
		await rm( dir, { recursive: true, force: true } );
	}
} );
