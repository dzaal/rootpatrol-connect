# RootPatrol Connect 0.7.95

WordPress companion to your hosting provider’s RootPatrol installation, published by Microscience. GPL-2.0-or-later.

The hosting administrator uses RootPatrol → WordPress Plugin to install and activate the public release, select the available pages, and remove an installation. New managed installations start with Uptime Monitor only. The WordPress user sees only enabled pages; the RootPatrol menu opens the first one directly. Disabled page URLs and AJAX views are refused. The dashboard widget follows the uptime setting.

Optional pages are Uptime Monitor, Bot Blocker, Malware Scanner, WordPress integrity, Website Reputation, Database scan, Administrator Security, Overview and connection details. The plugin displays existing measurements from the hosting service. It does not run scans or uptime checks in WordPress. Features depend on the provider’s available data. WordPress multisite is not supported.

The hosting administrator provisions the exact website URL, canonical website identity, HTTPS API endpoint and a revocable website-bound credential. Credentials stay in server-side WordPress options and are never printed in the browser. Requests require manage_options and a nonce; TLS verification stays enabled, redirects are refused and responses are bounded. Changing the website URL invalidates the connection.

The central manager installs the rootpatrol-connect.zip asset from the public GitHub release. Uninstall deletes the plugin’s connection and feature options; the central manager revokes its credentials. Removing the plugin does not remove website content.

Requirements: WordPress 6.0 or later, PHP 7.4 or later. Dutch translations are included; other WordPress locales fall back to English.
