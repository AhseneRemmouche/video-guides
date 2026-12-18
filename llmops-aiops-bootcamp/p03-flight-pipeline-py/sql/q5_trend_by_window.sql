-- One point per pipeline run (every 30-minute window) instead of one point per day
SELECT
    window_start,
    SUM(total_flights) AS total_flights
FROM FLIGHTS.FLIGHTS_SCHEMA.FLIGHT_TABLE
GROUP BY window_start
ORDER BY window_start;
