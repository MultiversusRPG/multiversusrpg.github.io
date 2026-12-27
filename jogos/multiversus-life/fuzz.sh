#!/usr/bin/env bash
set -e
echo "▶ Rodando Fuzzer Definitivo + Master Fuzzer + Auditoria v3..."
node jogos/multiversus-life/tests/definitive-fuzzer.js "$@"
node jogos/multiversus-life/tests/master-fuzzer.js
node jogos/multiversus-life/tests/v3-audit.js
echo "✅ TUDO VERDE! Relatório salvo em jogos/multiversus-life/tests/last-fuzzer-report.txt"
