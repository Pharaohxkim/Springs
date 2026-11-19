from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    env: str = "development"
    log_level: str = "INFO"

    supabase_url: str
    supabase_service_role_key: str
    supabase_db_url: str
    storage_bucket: str = "suzzie-springs-documents"

    internal_auth_token: str

    fcm_project_id: str | None = None
    fcm_client_email: str | None = None
    fcm_private_key: str | None = None

    @property
    def fcm_configured(self) -> bool:
        return bool(self.fcm_project_id and self.fcm_client_email and self.fcm_private_key)


settings = Settings()