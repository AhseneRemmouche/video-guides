-- Run in a Snowflake SQL worksheet when you have finished the project
DROP DATABASE IF EXISTS FLIGHTS;   -- removes the schema, the table and its rows
ALTER WAREHOUSE COMPUTE_WH SUSPEND; -- stops the warehouse using credits right now
