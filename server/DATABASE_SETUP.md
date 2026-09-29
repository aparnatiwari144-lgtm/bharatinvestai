# BharatInvest AI Database Setup

This document provides instructions for setting up the PostgreSQL database required by the server.

## Option 1: Docker Compose (Recommended)
This requires Docker and Docker Compose installed.

1. Navigate to the `server` directory.
2. Run `docker-compose up -d`
3. The database will automatically initialize using `init.sql` and run on `localhost:5432`.

## Option 2: Local PostgreSQL
If you prefer running a local PostgreSQL instance:

1. Create a user `bharatinvest` with password `bharatinvest_dev`.
2. Create a database `bharatinvest` owned by `bharatinvest`.
3. Run the SQL script found in `server/db/init.sql` against the new database.
    - Example: `psql -U bharatinvest -d bharatinvest -f db/init.sql`

## Verifying the Connection
1. Ensure your `.env` contains the correct `DATABASE_URL`:
   `DATABASE_URL=postgresql://bharatinvest:bharatinvest_dev@localhost:5432/bharatinvest`
2. Start the server with `npm run dev`. If there are no pool error logs, you are successfully connected!
