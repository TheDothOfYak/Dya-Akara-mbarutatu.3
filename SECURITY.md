© 2026 Isaac Flake. All Rights Reserved.

# Security

Found a security problem in Flake Games? Please don't open a public issue.
Report it privately through GitHub: **Security → Report a vulnerability** on this repository.

Never commit secrets (the Supabase `service_role` key, Firebase service-account JSON,
passwords). The only key that belongs in the code is the public *anon* key in `js/config.js`.
