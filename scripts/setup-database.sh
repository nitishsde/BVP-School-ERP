#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mysql -u root -p < database/SETUP_DEMO.sql
