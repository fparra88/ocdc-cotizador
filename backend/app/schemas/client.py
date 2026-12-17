from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ClientIn(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    rfc: str = Field(default="", max_length=13)
    email: str = Field(default="", max_length=255)
    phone: str = Field(default="", max_length=50)
    address: str = Field(default="", max_length=1000)
    contact_name: str = Field(default="", max_length=255)
    notes: str = Field(default="", max_length=2000)


class ClientRead(ClientIn):
    model_config = ConfigDict(from_attributes=True)
    id: int
    created_at: datetime
