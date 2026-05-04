// Keys match get_plugin_data() return shape; values are the header labels.
export const DEFAULT_HEADERS = {
	Name:            'Plugin Name',
	PluginURI:       'Plugin URI',
	Version:         'Version',
	Description:     'Description',
	Author:          'Author',
	AuthorURI:       'Author URI',
	TextDomain:      'Text Domain',
	DomainPath:      'Domain Path',
	Network:         'Network',
	RequiresWP:      'Requires at least',
	RequiresPHP:     'Requires PHP',
	UpdateURI:       'Update URI',
	RequiresPlugins: 'Requires Plugins',
	License:         'License',
	LicenseURI:      'License URI',
};

export const SITEWIDE_DEPRECATED = 'Site Wide Only'; // -> Network
export const HEADER_BYTES = 8192; // WP only reads the first 8KB
