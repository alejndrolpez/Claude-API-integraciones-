#!/usr/bin/env bash
# Ejecutar en Cloud Shell: crea la máquina gratuita (e2-micro) que ejecuta wa-recordatorios.
# Uso: bash crear-vm.sh <ID_PROYECTO> [ID_CUENTA_FACTURACION]
set -euo pipefail
PROYECTO="${1:?Falta el ID del proyecto}"
FACTURACION="${2:-}"
ZONA="us-central1-a"   # el nivel gratuito de e2-micro solo cubre us-west1, us-central1 y us-east1
NOMBRE="wa-recordatorios"
RAMA="${RAMA:-main}"

gcloud config set project "$PROYECTO"
gcloud services enable compute.googleapis.com

if ! gcloud compute instances describe "$NOMBRE" --zone "$ZONA" >/dev/null 2>&1; then
  curl -fsSL "https://raw.githubusercontent.com/alejndrolpez/Claude-API-integraciones-/${RAMA}/whatsapp-recordatorios/deploy/vm-init.sh" -o /tmp/vm-init.sh
  gcloud compute instances create "$NOMBRE" \
    --zone "$ZONA" --machine-type e2-micro \
    --image-family debian-12 --image-project debian-cloud \
    --boot-disk-size 30GB --boot-disk-type pd-standard \
    --metadata-from-file startup-script=/tmp/vm-init.sh
else
  echo "La máquina $NOMBRE ya existe."
fi

# Alerta de presupuesto de 1 € para avisar si algo empezara a cobrar.
if [ -n "$FACTURACION" ]; then
  gcloud services enable billingbudgets.googleapis.com
  if ! gcloud billing budgets list --billing-account "$FACTURACION" --format='value(displayName)' | grep -qx "$NOMBRE"; then
    gcloud billing budgets create --billing-account "$FACTURACION" --display-name "$NOMBRE" \
      --budget-amount 1EUR --threshold-rule percent=0.5 --threshold-rule percent=1.0
  fi
fi
echo "Listo. Espera ~5 minutos a que la máquina termine de instalarse."
