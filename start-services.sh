#!/bin/bash
set -e

# Start hisaabbol on port 5000
cd /app/hisaabbol/backend
if [ -f main.py ]; then
    python main.py --port 5000 &
elif [ -f app.py ]; then
    python app.py --port 5000 &
else
    uvicorn main:app --host 0.0.0.0 --port 5000 &
fi

HISAABBOL_PID=$!

# Start foreman on port 5001
cd /app/foreman
if [ -f main.py ]; then
    python main.py --port 5001 &
elif [ -f app.py ]; then
    python app.py --port 5001 &
else
    uvicorn main:app --host 0.0.0.0 --port 5001 &
fi

FOREMAN_PID=$!

# Wait for both processes
wait $HISAABBOL_PID $FOREMAN_PID
