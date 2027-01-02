import type { Outlet } from "@/types/domain";
import type { ApiOutletDto } from "./portal.api";

export function mapApiOutletToDomain(dto: ApiOutletDto): Outlet {
  return {
    id: dto.id,
    organizationId: dto.organizationId,
    businessEntityId: dto.businessEntityId,
    label: dto.label,
    name: dto.name,
    omcBrand: dto.omcBrand,
    address: dto.address,
    city: dto.city,
    state: dto.state,
    pincode: dto.pincode,
    latitude: dto.latitude,
    longitude: dto.longitude,
    hours: dto.hours,
    open: dto.isOpen,
    fuels: dto.fuels,
    facilities: dto.facilities,
    saarthiVisibilityEnabled: dto.saarthiVisibilityEnabled,
    verificationStatus: dto.verificationStatus,
    summaryLive:
      dto.verificationStatus === "verified"
        ? `${dto.label} is live on Saarthi and every document is verified.`
        : `${dto.label} is configured and awaiting verification.`,
  };
}
