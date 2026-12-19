-- Creates an isolated database for automated tests. It is never used by the app.
SELECT 'CREATE DATABASE nilesky_test OWNER nilesky'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'nilesky_test')\gexec
