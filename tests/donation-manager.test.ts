import { describe, it, expect, beforeEach } from "vitest";

const ERR_INVALID_CAMPAIGN = 100;
const ERR_INSUFFICIENT_AMOUNT = 101;
const ERR_DONATION_FAILED = 102;
const ERR_NOT_AUTHORIZED = 103;
const ERR_DONATION_NOT_FOUND = 104;
const ERR_INVALID_STATUS = 105;
const ERR_REFUND_NOT_ALLOWED = 106;
const ERR_AUTHORITY_NOT_VERIFIED = 108;
const ERR_INVALID_MIN_DONATION = 109;
const ERR_INVALID_MAX_DONATION = 110;
const ERR_MAX_DONATIONS_EXCEEDED = 113;
const ERR_INVALID_DONATION_TYPE = 114;
const ERR_INVALID_CURRENCY = 115;
const ERR_INVALID_MEMO_LENGTH = 116;
const ERR_INVALID_RECURRENCE = 117;
const ERR_INVALID_REFUND_PERCENT = 119;
const ERR_INVALID_LOCATION = 120;
const ERR_CAMPAIGN_PAUSED = 122;
const ERR_DONATION_ALREADY_REFUNDED = 123;

interface Donation {
  donor: string;
  campaignId: number;
  amount: number;
  timestamp: number;
  status: string;
  donationType: string;
  currency: string;
  memo: string;
  recurrence: number;
  anonymous: boolean;
  refundPercent: number;
  location: string;
}

interface DonationUpdate {
  updateAmount: number;
  updateStatus: string;
  updateTimestamp: number;
  updater: string;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class DonationManagerMock {
  state: {
    nextDonationId: number;
    maxDonations: number;
    minDonation: number;
    maxDonation: number;
    authorityContract: string | null;
    donationFeePercent: number;
    totalDonated: number;
    totalRefunded: number;
    paused: boolean;
    donations: Map<number, Donation>;
    donationsByDonor: Map<string, number[]>;
    donationUpdates: Map<number, DonationUpdate>;
  } = {
    nextDonationId: 0,
    maxDonations: 100000,
    minDonation: 1,
    maxDonation: 1000000000,
    authorityContract: null,
    donationFeePercent: 1,
    totalDonated: 0,
    totalRefunded: 0,
    paused: false,
    donations: new Map(),
    donationsByDonor: new Map(),
    donationUpdates: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  stxTransfers: Array<{ amount: number; from: string; to: string }> = [];
  campaignRegistry: Map<number, any> = new Map();
  notifications: Array<{ donor: string; id: number; campaignId: number; amount: number }> = [];

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextDonationId: 0,
      maxDonations: 100000,
      minDonation: 1,
      maxDonation: 1000000000,
      authorityContract: null,
      donationFeePercent: 1,
      totalDonated: 0,
      totalRefunded: 0,
      paused: false,
      donations: new Map(),
      donationsByDonor: new Map(),
      donationUpdates: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.stxTransfers = [];
    this.campaignRegistry = new Map();
    this.notifications = [];
  }

  setCampaign(campaignId: number) {
    this.campaignRegistry.set(campaignId, {});
  }

  notifyDonor(donor: string, id: number, campaignId: number, amount: number) {
    this.notifications.push({ donor, id, campaignId, amount });
    return { ok: true, value: true };
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (contractPrincipal === "SP000000000000000000002Q6VF78") {
      return { ok: false, value: false };
    }
    if (this.state.authorityContract !== null) {
      return { ok: false, value: false };
    }
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setMinDonation(newMin: number): Result<boolean> {
    if (!this.state.authorityContract) return { ok: false, value: false };
    if (newMin <= 0) return { ok: false, value: ERR_INVALID_MIN_DONATION };
    this.state.minDonation = newMin;
    return { ok: true, value: true };
  }

  setMaxDonation(newMax: number): Result<boolean> {
    if (!this.state.authorityContract) return { ok: false, value: false };
    if (newMax <= this.state.minDonation) return { ok: false, value: ERR_INVALID_MAX_DONATION };
    this.state.maxDonation = newMax;
    return { ok: true, value: true };
  }

  setDonationFeePercent(newPercent: number): Result<boolean> {
    if (!this.state.authorityContract) return { ok: false, value: false };
    if (newPercent > 10) return { ok: false, value: false };
    this.state.donationFeePercent = newPercent;
    return { ok: true, value: true };
  }

  pauseContract(): Result<boolean> {
    if (!this.state.authorityContract) return { ok: false, value: false };
    this.state.paused = true;
    return { ok: true, value: true };
  }

  unpauseContract(): Result<boolean> {
    if (!this.state.authorityContract) return { ok: false, value: false };
    this.state.paused = false;
    return { ok: true, value: true };
  }

  donate(
    campaignId: number,
    amount: number,
    donationType: string,
    currency: string,
    memo: string,
    recurrence: number,
    anonymous: boolean,
    refundPercent: number,
    location: string
  ): Result<number> {
    if (this.state.paused) return { ok: false, value: ERR_CAMPAIGN_PAUSED };
    if (this.state.nextDonationId >= this.state.maxDonations) return { ok: false, value: ERR_MAX_DONATIONS_EXCEEDED };
    if (!this.campaignRegistry.has(campaignId)) return { ok: false, value: ERR_INVALID_CAMPAIGN };
    if (amount < this.state.minDonation || amount > this.state.maxDonation) return { ok: false, value: ERR_INSUFFICIENT_AMOUNT };
    if (!["one-time", "recurring"].includes(donationType)) return { ok: false, value: ERR_INVALID_DONATION_TYPE };
    if (!["STX", "BTC"].includes(currency)) return { ok: false, value: ERR_INVALID_CURRENCY };
    if (memo.length > 256) return { ok: false, value: ERR_INVALID_MEMO_LENGTH };
    if (recurrence !== 0 && (recurrence <= 0 || recurrence > 365)) return { ok: false, value: ERR_INVALID_RECURRENCE };
    if (refundPercent > 100) return { ok: false, value: ERR_INVALID_REFUND_PERCENT };
    if (location.length > 100) return { ok: false, value: ERR_INVALID_LOCATION };
    if (this.caller === "SP000000000000000000002Q6VF78") return { ok: false, value: ERR_INVALID_CAMPAIGN };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };

    const fee = Math.floor(amount * this.state.donationFeePercent / 100);
    const netAmount = amount - fee;
    this.stxTransfers.push({ amount: fee, from: this.caller, to: this.state.authorityContract });
    this.stxTransfers.push({ amount: netAmount, from: this.caller, to: "contract" });

    const id = this.state.nextDonationId;
    const donation: Donation = {
      donor: this.caller,
      campaignId,
      amount,
      timestamp: this.blockHeight,
      status: "active",
      donationType,
      currency,
      memo,
      recurrence,
      anonymous,
      refundPercent,
      location,
    };
    this.state.donations.set(id, donation);
    const currentList = this.state.donationsByDonor.get(this.caller) || [];
    this.state.donationsByDonor.set(this.caller, [...currentList, id].slice(-100));
    this.state.nextDonationId++;
    this.state.totalDonated += amount;
    this.notifyDonor(this.caller, id, campaignId, amount);
    return { ok: true, value: id };
  }

  getDonation(id: number): Donation | undefined {
    return this.state.donations.get(id);
  }

  updateDonation(id: number, updateAmount: number, updateStatus: string): Result<boolean> {
    const donation = this.state.donations.get(id);
    if (!donation) return { ok: false, value: false };
    if (donation.donor !== this.caller) return { ok: false, value: false };
    if (updateAmount < this.state.minDonation || updateAmount > this.state.maxDonation) return { ok: false, value: false };
    if (!["active", "refunded", "pending"].includes(updateStatus)) return { ok: false, value: false };

    const updated: Donation = { ...donation, amount: updateAmount, status: updateStatus, timestamp: this.blockHeight };
    this.state.donations.set(id, updated);
    this.state.donationUpdates.set(id, {
      updateAmount,
      updateStatus,
      updateTimestamp: this.blockHeight,
      updater: this.caller,
    });
    return { ok: true, value: true };
  }

  refundDonation(id: number): Result<number> {
    const donation = this.state.donations.get(id);
    if (!donation) return { ok: false, value: ERR_DONATION_NOT_FOUND };
    if (donation.donor !== this.caller) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (donation.status !== "active") return { ok: false, value: ERR_REFUND_NOT_ALLOWED };
    if (donation.status === "refunded") return { ok: false, value: ERR_DONATION_ALREADY_REFUNDED };

    const refundAmount = Math.floor(donation.amount * donation.refundPercent / 100);
    if (refundAmount <= 0) return { ok: false, value: ERR_INSUFFICIENT_AMOUNT };

    this.stxTransfers.push({ amount: refundAmount, from: "contract", to: donation.donor });
    const updated: Donation = { ...donation, status: "refunded" };
    this.state.donations.set(id, updated);
    this.state.totalRefunded += refundAmount;
    return { ok: true, value: refundAmount };
  }

  getDonationCount(): Result<number> {
    return { ok: true, value: this.state.nextDonationId };
  }

  getTotalDonated(): Result<number> {
    return { ok: true, value: this.state.totalDonated };
  }

  getTotalRefunded(): Result<number> {
    return { ok: true, value: this.state.totalRefunded };
  }

  isPaused(): Result<boolean> {
    return { ok: true, value: this.state.paused };
  }
}

describe("DonationManager", () => {
  let contract: DonationManagerMock;

  beforeEach(() => {
    contract = new DonationManagerMock();
    contract.reset();
  });

  it("sets authority contract successfully", () => {
    const result = contract.setAuthorityContract("ST2TEST");
    expect(result.ok).toBe(true);
    expect(contract.state.authorityContract).toBe("ST2TEST");
  });

  it("creates a donation successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.setCampaign(1);
    const result = contract.donate(1, 1000, "one-time", "STX", "For good cause", 0, false, 50, "CityZ");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    const donation = contract.getDonation(0);
    expect(donation?.amount).toBe(1000);
    expect(donation?.status).toBe("active");
    expect(contract.state.totalDonated).toBe(1000);
    expect(contract.stxTransfers).toEqual([
      { amount: 10, from: "ST1TEST", to: "ST2TEST" },
      { amount: 990, from: "ST1TEST", to: "contract" },
    ]);
    expect(contract.notifications).toEqual([{ donor: "ST1TEST", id: 0, campaignId: 1, amount: 1000 }]);
  });

  it("rejects donation without authority", () => {
    contract.setCampaign(1);
    const result = contract.donate(1, 1000, "one-time", "STX", "For good cause", 0, false, 50, "CityZ");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_AUTHORITY_NOT_VERIFIED);
  });

  it("rejects invalid campaign", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.donate(999, 1000, "one-time", "STX", "For good cause", 0, false, 50, "CityZ");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_CAMPAIGN);
  });

  it("rejects insufficient amount", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.setCampaign(1);
    const result = contract.donate(1, 0, "one-time", "STX", "For good cause", 0, false, 50, "CityZ");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INSUFFICIENT_AMOUNT);
  });

  it("updates donation successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.setCampaign(1);
    contract.donate(1, 1000, "one-time", "STX", "For good cause", 0, false, 50, "CityZ");
    const result = contract.updateDonation(0, 2000, "pending");
    expect(result.ok).toBe(true);
    const donation = contract.getDonation(0);
    expect(donation?.amount).toBe(2000);
    expect(donation?.status).toBe("pending");
    const update = contract.state.donationUpdates.get(0);
    expect(update?.updateAmount).toBe(2000);
    expect(update?.updateStatus).toBe("pending");
  });

  it("rejects update by non-donor", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.setCampaign(1);
    contract.donate(1, 1000, "one-time", "STX", "For good cause", 0, false, 50, "CityZ");
    contract.caller = "ST3FAKE";
    const result = contract.updateDonation(0, 2000, "pending");
    expect(result.ok).toBe(false);
  });

  it("refunds donation successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.setCampaign(1);
    contract.donate(1, 1000, "one-time", "STX", "For good cause", 0, false, 50, "CityZ");
    const result = contract.refundDonation(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(500);
    const donation = contract.getDonation(0);
    expect(donation?.status).toBe("refunded");
    expect(contract.state.totalRefunded).toBe(500);
    expect(contract.stxTransfers[2]).toEqual({ amount: 500, from: "contract", to: "ST1TEST" });
  });

  it("rejects refund for non-active donation", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.setCampaign(1);
    contract.donate(1, 1000, "one-time", "STX", "For good cause", 0, false, 50, "CityZ");
    contract.updateDonation(0, 1000, "pending");
    const result = contract.refundDonation(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_REFUND_NOT_ALLOWED);
  });

  it("rejects donation when paused", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.pauseContract();
    contract.setCampaign(1);
    const result = contract.donate(1, 1000, "one-time", "STX", "For good cause", 0, false, 50, "CityZ");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_CAMPAIGN_PAUSED);
  });

  it("sets min donation successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.setMinDonation(10);
    expect(result.ok).toBe(true);
    expect(contract.state.minDonation).toBe(10);
  });

  it("gets total donated correctly", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.setCampaign(1);
    contract.donate(1, 1000, "one-time", "STX", "For good cause", 0, false, 50, "CityZ");
    const result = contract.getTotalDonated();
    expect(result.value).toBe(1000);
  });

  it("gets donation count correctly", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.setCampaign(1);
    contract.donate(1, 1000, "one-time", "STX", "For good cause", 0, false, 50, "CityZ");
    contract.donate(1, 2000, "recurring", "STX", "Monthly", 30, true, 100, "TownA");
    const result = contract.getDonationCount();
    expect(result.value).toBe(2);
  });

  it("rejects invalid donation type", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.setCampaign(1);
    const result = contract.donate(1, 1000, "invalid", "STX", "For good cause", 0, false, 50, "CityZ");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_DONATION_TYPE);
  });

  it("rejects max donations exceeded", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.setCampaign(1);
    contract.state.maxDonations = 1;
    contract.donate(1, 1000, "one-time", "STX", "For good cause", 0, false, 50, "CityZ");
    const result = contract.donate(1, 2000, "one-time", "STX", "Another", 0, false, 50, "CityZ");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_DONATIONS_EXCEEDED);
  });
});