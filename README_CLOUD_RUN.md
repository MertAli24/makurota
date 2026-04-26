Cloud Run deployment steps (quick).

1) Install & authenticate gcloud:
   https://cloud.google.com/sdk/docs/install

2) Configure project and region:
   gcloud config set project YOUR_GCP_PROJECT_ID
   gcloud config set run/region europe-west1

3) Build and push container (using Cloud Build):
   gcloud builds submit --tag gcr.io/YOUR_GCP_PROJECT_ID/makurota

4) Deploy to Cloud Run:
   gcloud run deploy makurota --image gcr.io/YOUR_GCP_PROJECT_ID/makurota --platform managed --allow-unauthenticated --set-env-vars MONGO_URI="YOUR_MONGO_URI",SESSION_SECRET="your_secret"

Notes:
- Ensure your MongoDB is reachable from Cloud Run (VPC, public IP, or Atlas with IP allowlist).
- Adjust NODE_ENV and other env vars as needed.
- Use Artifact Registry if preferred instead of Container Registry.
