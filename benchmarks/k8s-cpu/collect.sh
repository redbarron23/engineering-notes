#!/usr/bin/env bash
# Collect real CPU measurements from a local Kubernetes cluster.
#   ./collect.sh setup                 deploy the app and load generator
#   ./collect.sh designed OUT.csv      fixed pod counts x several traffic levels (~25 min)
#   ./collect.sh autoscaled OUT.csv    HPA on, traffic ramps up and down (~30 min)
#   ./collect.sh teardown              delete the namespace
# Needs kubectl pointed at a local cluster with metrics-server (kubectl top must work).
set -euo pipefail
cd "$(dirname "$0")"
NS=cpu-lab
URL=http://cpu-app.$NS.svc:8080/
HOLD=${HOLD:-90}      # seconds of load per step
WARM=${WARM:-40}      # seconds before the first CPU sample in a step

cpu_now() { # total CPU cores of the app pods, from metrics-server
  kubectl top pods -n $NS -l app=cpu-app --no-headers | awk '{gsub("m","",$2); s+=$2} END {printf "%.3f", s/1000}'
}
ready_pods() { kubectl get deploy cpu-app -n $NS -o jsonpath='{.status.readyReplicas}'; }

step() { # step EXPERIMENT TARGET_RPS OUT
  local exp=$1 rate=$2 out=$3
  kubectl exec -n $NS deploy/loadgen -- python /app/loadgen.py "$URL" "$rate" "$HOLD" > /tmp/cpu-lab-lg.txt &
  local lg=$!
  sleep "$WARM"
  local pods; pods=$(ready_pods)
  local c1 c2 c3
  c1=$(cpu_now); sleep 15; c2=$(cpu_now); sleep 15; c3=$(cpu_now)
  wait "$lg"
  local achieved; achieved=$(cut -d, -f2 /tmp/cpu-lab-lg.txt)
  local errors; errors=$(cut -d, -f3 /tmp/cpu-lab-lg.txt)
  local cpu; cpu=$(awk -v a="$c1" -v b="$c2" -v c="$c3" 'BEGIN {printf "%.3f", (a+b+c)/3}')
  echo "$exp,$pods,$rate,$achieved,$cpu,$errors,$(date -u +%FT%TZ)" | tee -a "$out"
}

header() { [ -s "$1" ] || echo "experiment,pods,target_rps,rps,cpu_cores,errors,time_utc" > "$1"; }

case "${1:-}" in
  setup)
    kubectl apply -f k8s/manifests.yaml
    kubectl create configmap cpu-lab-code -n $NS --from-file=k8s/app.py --from-file=k8s/loadgen.py \
      --dry-run=client -o yaml | kubectl apply -f -
    kubectl rollout restart deploy/cpu-app deploy/loadgen -n $NS
    kubectl rollout status deploy/cpu-app -n $NS && kubectl rollout status deploy/loadgen -n $NS
    kubectl top pods -n $NS || echo "kubectl top failed: install metrics-server first"
    ;;
  designed)
    out=${2:?output csv}; header "$out"
    kubectl delete hpa cpu-app -n $NS --ignore-not-found
    for pods in 1 2 4; do
      kubectl scale deploy/cpu-app -n $NS --replicas=$pods
      kubectl rollout status deploy/cpu-app -n $NS
      sleep 30   # let the new pods settle
      for rate in 20 50 100 200 400; do step designed $rate "$out"; done
    done
    ;;
  autoscaled)
    out=${2:?output csv}; header "$out"
    kubectl scale deploy/cpu-app -n $NS --replicas=1
    kubectl apply -f k8s/hpa.yaml
    for rate in 20 50 100 150 200 300 400 400 300 200 150 100 50 20; do step autoscaled $rate "$out"; done
    kubectl delete hpa cpu-app -n $NS
    ;;
  teardown)
    kubectl delete namespace $NS
    ;;
  *)
    sed -n '2,7p' "$0"; exit 1 ;;
esac
