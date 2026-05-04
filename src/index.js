import { readFile, readdir, open } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { DEFAULT_HEADERS, SITEWIDE_DEPRECATED, HEADER_BYTES } from './headers.js';

/**
 * Parse a WordPress plugin file header from raw PHP content.
 *
 * @param {string} content - PHP file contents
 * @param {{ headers?: Record<string,string>, includeSitewide?: boolean }} [options]
 * @returns {Record<string,string>}
 */
export function parsePluginHeader( content, options = {} ) {
	const headers = options.headers ?? DEFAULT_HEADERS;
	// BOM strip, CRLF normalize, slice to WP's 8KB window
	const data = content
		.replace( /^\uFEFF/, '' )
		.replace( /\r\n?/g, '\n' )
		.slice( 0, HEADER_BYTES );

	const result = {};
	for ( const [ key, label ] of Object.entries( headers ) ) {
		result[ key ] = matchHeader( data, label );
	}

	if ( options.includeSitewide !== false && ! result.Network ) {
		const sw = matchHeader( data, SITEWIDE_DEPRECATED );
		if ( sw ) {
			result.Network = sw;
		}
	}
	return result;
}

function matchHeader( data, label ) {
	const re = new RegExp(
		`^(?:[ \\t]*<\\?php)?[ \\t/*#@]*${ escapeRegex( label ) }:(.*)$`,
		'mi'
	);
	const m = data.match( re );
	if ( ! m ) {
		return '';
	}
	// Strip trailing */ or ?> and surrounding whitespace
	return m[ 1 ].replace( /\s*(?:\*\/|\?>).*$/, '' ).trim();
}

const escapeRegex = ( s ) => s.replace( /[.*+?^${}()|[\]\\]/g, '\\$&' );

/**
 * Read and parse a WP plugin entry file.
 *
 * @param {string} filePath
 * @param {object} [options]
 * @returns {Promise<Record<string,string>>}
 */
export async function getPluginData( filePath, options ) {
	const buf = await readFile( filePath );
	return parsePluginHeader( buf.toString( 'utf8' ), options );
}

/**
 * Synchronous variant of getPluginData.
 */
export function getPluginDataSync( filePath, options ) {
	const buf = readFileSync( filePath );
	return parsePluginHeader( buf.toString( 'utf8' ), options );
}

/**
 * Scan a directory for the WP plugin entry file.
 * Top-level PHP files only — same scope WP uses.
 * Prefers a file matching the directory name (my-plugin/my-plugin.php).
 *
 * @param {string} dir
 * @returns {Promise<string|null>}
 */
export async function findPluginEntry( dir ) {
	const entries = await readdir( dir, { withFileTypes: true } );
	const phpFiles = entries
		.filter( ( e ) => e.isFile() && e.name.endsWith( '.php' ) )
		.map( ( e ) => join( dir, e.name ) );

	const dirName = basename( dir );
	phpFiles.sort( ( a, b ) => {
		const aMatch = basename( a, '.php' ) === dirName;
		const bMatch = basename( b, '.php' ) === dirName;
		if ( aMatch !== bMatch ) {
			return aMatch ? -1 : 1;
		}
		return a.localeCompare( b );
	} );

	for ( const file of phpFiles ) {
		if ( await hasPluginNameHeader( file ) ) {
			return file;
		}
	}
	return null;
}

async function hasPluginNameHeader( file ) {
	const fh = await open( file, 'r' );
	try {
		const buf = Buffer.alloc( HEADER_BYTES );
		const { bytesRead } = await fh.read( buf, 0, HEADER_BYTES, 0 );
		const head = buf.subarray( 0, bytesRead ).toString( 'utf8' );
		return /^[ \t/*#@]*Plugin Name:/im.test( head );
	} finally {
		await fh.close();
	}
}

export { DEFAULT_HEADERS, HEADER_BYTES } from './headers.js';
