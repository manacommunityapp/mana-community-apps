import api from "@/services/apiClient";
import { admissionStatusLabel, healthService, isoFromIndianDate, medicineStatusLabel } from "@/services/healthService";

jest.mock("@/services/apiClient", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));
const mocked = api as unknown as { get: jest.Mock; post: jest.Mock };

describe("medicine and admission requests", () => {
  beforeEach(() => jest.clearAllMocks());

  it("sends the medicines without a price", async () => {
    mocked.post.mockResolvedValue({ data: { orderUuid: "o-1" } });
    await healthService.requestMedicines({ items: [{ medicineName: "Paracetamol", quantity: 2 }], deliverySlot: "Evening", deliveryAddress: "A, 402" });
    const [path, body] = mocked.post.mock.calls[0];
    expect(path).toBe("/health/pharmacy/orders");
    expect(JSON.stringify(body)).not.toMatch(/price/i);
  });

  it("fails with the server's reason when nobody could be told", async () => {
    mocked.post.mockRejectedValue({ response: { status: 409, data: { message: "Your request was not sent because your society has no admin in the app to receive it." } } });
    await expect(healthService.requestAdmission({
      patientName: "Ravi", hospitalName: "City Hospital", department: "Cardiology", wardPreference: "GENERAL", contactPhone: "9000000001",
    })).rejects.toThrow("was not sent");
  });

  it("does not turn a failed load into an empty list", async () => {
    mocked.get.mockRejectedValue(new Error("offline"));
    await expect(healthService.getMyMedicineOrders()).rejects.toThrow();
    await expect(healthService.getMyAdmissions()).rejects.toThrow();
    await expect(healthService.getProviders("PHARMACY")).rejects.toThrow();
  });

  it("says a new request is only with the society office", () => {
    expect(medicineStatusLabel("PLACED")).toBe("Sent to society office");
    expect(admissionStatusLabel("REQUESTED")).toBe("Sent to society office");
  });

  it("reads an Indian date and refuses one that does not exist", () => {
    expect(isoFromIndianDate("5/1/2027")).toBe("2027-01-05");
    expect(isoFromIndianDate("31/02/2027")).toBeNull();
    expect(isoFromIndianDate("tomorrow")).toBeNull();
  });
});
