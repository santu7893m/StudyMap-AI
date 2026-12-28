# Security

Report security concerns privately to the maintainer using a private reporting channel. Do not post credentials, chat logs or student data in issues. Include the affected version, impact and a minimal reproduction using synthetic data. Set up a monitored private reporting contact before public release.

Keep server credentials out of client variables, images and logs. Use separate Supabase projects for development and production. Verify row and object access as two unrelated users. Use HTTPS, set hosting request limits and restrict auth callbacks. Treat downloaded backups as sensitive. If a key leaks, revoke it at its provider and replace it. Replacing the vault secret invalidates remembered keys.

The test database simulates auth and object storage. A passing test is not a production security audit.
