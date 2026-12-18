SELECT
    DATE(window_start) AS flight_date,
    SUM(total_flights) AS total_flights
FROM FLIGHTS.FLIGHTS_SCHEMA.FLIGHT_TABLE
GROUP BY DATE(window_start)
ORDER BY flight_date;
