// player-registry.test.ts

import { describe, it, expect, beforeEach } from "vitest";
import { stringUtf8CV, uintCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_CONTRACT_DURATION = 102;
const ERR_INVALID_POSITION = 103;
const ERR_INVALID_PERFORMANCE_RATING = 104;
const ERR_INVALID_AGE = 105;
const ERR_PLAYER_ALREADY_EXISTS = 106;
const ERR_PLAYER_NOT_FOUND = 107;
const ERR_INVALID_PLAYER_TYPE = 115;
const ERR_INVALID_INJURY_RISK = 116;
const ERR_INVALID_CONTRACT_STATUS = 117;
const ERR_INVALID_NATIONALITY = 118;
const ERR_INVALID_CURRENCY = 119;
const ERR_INVALID_MIN_VALUE = 110;
const ERR_INVALID_TRANSFER_FEE = 111;
const ERR_MAX_PLAYERS_EXCEEDED = 114;
const ERR_INVALID_UPDATE_PARAM = 113;
const ERR_AUTHORITY_NOT_VERIFIED = 109;

interface Player {
  name: string;
  club: string;
  contractDuration: number;
  position: string;
  performanceRating: number;
  age: number;
  timestamp: number;
  registrant: string;
  playerType: string;
  injuryRisk: number;
  contractStatus: string;
  nationality: string;
  currency: string;
  status: boolean;
  minValue: number;
  transferFee: number;
  totalSupply: number;
  tokenizedValue: number;
}

interface PlayerUpdate {
  updateName: string;
  updateContractDuration: number;
  updatePerformanceRating: number;
  updateTimestamp: number;
  updater: string;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class PlayerRegistryMock {
  state: {
    nextPlayerId: number;
    maxPlayers: number;
    registrationFee: number;
    authorityContract: string | null;
    players: Map<number, Player>;
    playerUpdates: Map<number, PlayerUpdate>;
    playersByName: Map<string, number>;
  } = {
    nextPlayerId: 0,
    maxPlayers: 1000,
    registrationFee: 1000,
    authorityContract: null,
    players: new Map(),
    playerUpdates: new Map(),
    playersByName: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  authorities: Set<string> = new Set(["ST1TEST"]);
  stxTransfers: Array<{ amount: number; from: string; to: string | null }> = [];

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextPlayerId: 0,
      maxPlayers: 1000,
      registrationFee: 1000,
      authorityContract: null,
      players: new Map(),
      playerUpdates: new Map(),
      playersByName: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.authorities = new Set(["ST1TEST"]);
    this.stxTransfers = [];
  }

  isVerifiedAuthority(principal: string): Result<boolean> {
    return { ok: true, value: this.authorities.has(principal) };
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

  setRegistrationFee(newFee: number): Result<boolean> {
    if (!this.state.authorityContract) return { ok: false, value: false };
    this.state.registrationFee = newFee;
    return { ok: true, value: true };
  }

  registerPlayer(
    name: string,
    club: string,
    contractDuration: number,
    position: string,
    performanceRating: number,
    age: number,
    playerType: string,
    injuryRisk: number,
    contractStatus: string,
    nationality: string,
    currency: string,
    minValue: number,
    transferFee: number,
    totalSupply: number,
    tokenizedValue: number
  ): Result<number> {
    if (this.state.nextPlayerId >= this.state.maxPlayers) return { ok: false, value: ERR_MAX_PLAYERS_EXCEEDED };
    if (!name || name.length > 100) return { ok: false, value: ERR_INVALID_UPDATE_PARAM };
    if (contractDuration <= 0 || contractDuration > 10) return { ok: false, value: ERR_INVALID_CONTRACT_DURATION };
    if (!["forward", "midfielder", "defender", "goalkeeper"].includes(position)) return { ok: false, value: ERR_INVALID_POSITION };
    if (performanceRating < 0 || performanceRating > 100) return { ok: false, value: ERR_INVALID_PERFORMANCE_RATING };
    if (age < 16 || age > 40) return { ok: false, value: ERR_INVALID_AGE };
    if (!["professional", "amateur", "youth"].includes(playerType)) return { ok: false, value: ERR_INVALID_PLAYER_TYPE };
    if (injuryRisk > 50) return { ok: false, value: ERR_INVALID_INJURY_RISK };
    if (!["active", "expired", "suspended"].includes(contractStatus)) return { ok: false, value: ERR_INVALID_CONTRACT_STATUS };
    if (!nationality || nationality.length > 100) return { ok: false, value: ERR_INVALID_NATIONALITY };
    if (!["STX", "USD", "BTC"].includes(currency)) return { ok: false, value: ERR_INVALID_CURRENCY };
    if (minValue <= 0) return { ok: false, value: ERR_INVALID_MIN_VALUE };
    if (transferFee < 0) return { ok: false, value: ERR_INVALID_TRANSFER_FEE };
    if (this.state.playersByName.has(name)) return { ok: false, value: ERR_PLAYER_ALREADY_EXISTS };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };

    this.stxTransfers.push({ amount: this.state.registrationFee, from: this.caller, to: this.state.authorityContract });

    const id = this.state.nextPlayerId;
    const player: Player = {
      name,
      club,
      contractDuration,
      position,
      performanceRating,
      age,
      timestamp: this.blockHeight,
      registrant: this.caller,
      playerType,
      injuryRisk,
      contractStatus,
      nationality,
      currency,
      status: true,
      minValue,
      transferFee,
      totalSupply,
      tokenizedValue,
    };
    this.state.players.set(id, player);
    this.state.playersByName.set(name, id);
    this.state.nextPlayerId++;
    return { ok: true, value: id };
  }

  getPlayer(id: number): Player | null {
    return this.state.players.get(id) || null;
  }

  updatePlayer(id: number, updateName: string, updateContractDuration: number, updatePerformanceRating: number): Result<boolean> {
    const player = this.state.players.get(id);
    if (!player) return { ok: false, value: false };
    if (player.registrant !== this.caller) return { ok: false, value: false };
    if (!updateName || updateName.length > 100) return { ok: false, value: false };
    if (updateContractDuration <= 0 || updateContractDuration > 10) return { ok: false, value: false };
    if (updatePerformanceRating < 0 || updatePerformanceRating > 100) return { ok: false, value: false };
    if (this.state.playersByName.has(updateName) && this.state.playersByName.get(updateName) !== id) {
      return { ok: false, value: false };
    }

    const updated: Player = {
      ...player,
      name: updateName,
      contractDuration: updateContractDuration,
      performanceRating: updatePerformanceRating,
      timestamp: this.blockHeight,
    };
    this.state.players.set(id, updated);
    this.state.playersByName.delete(player.name);
    this.state.playersByName.set(updateName, id);
    this.state.playerUpdates.set(id, {
      updateName,
      updateContractDuration,
      updatePerformanceRating,
      updateTimestamp: this.blockHeight,
      updater: this.caller,
    });
    return { ok: true, value: true };
  }

  getPlayerCount(): Result<number> {
    return { ok: true, value: this.state.nextPlayerId };
  }

  checkPlayerExistence(name: string): Result<boolean> {
    return { ok: true, value: this.state.playersByName.has(name) };
  }
}

describe("PlayerRegistry", () => {
  let contract: PlayerRegistryMock;

  beforeEach(() => {
    contract = new PlayerRegistryMock();
    contract.reset();
  });

  it("registers a player successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.registerPlayer(
      "PlayerOne",
      "ST3CLUB",
      5,
      "forward",
      85,
      25,
      "professional",
      10,
      "active",
      "USA",
      "STX",
      1000,
      5000,
      10000,
      20000
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);

    const player = contract.getPlayer(0);
    expect(player?.name).toBe("PlayerOne");
    expect(player?.club).toBe("ST3CLUB");
    expect(player?.contractDuration).toBe(5);
    expect(player?.position).toBe("forward");
    expect(player?.performanceRating).toBe(85);
    expect(player?.age).toBe(25);
    expect(player?.playerType).toBe("professional");
    expect(player?.injuryRisk).toBe(10);
    expect(player?.contractStatus).toBe("active");
    expect(player?.nationality).toBe("USA");
    expect(player?.currency).toBe("STX");
    expect(player?.minValue).toBe(1000);
    expect(player?.transferFee).toBe(5000);
    expect(player?.totalSupply).toBe(10000);
    expect(player?.tokenizedValue).toBe(20000);
    expect(contract.stxTransfers).toEqual([{ amount: 1000, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects duplicate player names", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.registerPlayer(
      "PlayerOne",
      "ST3CLUB",
      5,
      "forward",
      85,
      25,
      "professional",
      10,
      "active",
      "USA",
      "STX",
      1000,
      5000,
      10000,
      20000
    );
    const result = contract.registerPlayer(
      "PlayerOne",
      "ST4CLUB",
      6,
      "midfielder",
      90,
      28,
      "professional",
      15,
      "active",
      "Canada",
      "USD",
      2000,
      10000,
      20000,
      40000
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_PLAYER_ALREADY_EXISTS);
  });

  it("rejects registration without authority contract", () => {
    const result = contract.registerPlayer(
      "NoAuth",
      "ST3CLUB",
      5,
      "forward",
      85,
      25,
      "professional",
      10,
      "active",
      "USA",
      "STX",
      1000,
      5000,
      10000,
      20000
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_AUTHORITY_NOT_VERIFIED);
  });

  it("rejects invalid contract duration", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.registerPlayer(
      "InvalidDuration",
      "ST3CLUB",
      11,
      "forward",
      85,
      25,
      "professional",
      10,
      "active",
      "USA",
      "STX",
      1000,
      5000,
      10000,
      20000
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_CONTRACT_DURATION);
  });

  it("rejects invalid position", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.registerPlayer(
      "InvalidPosition",
      "ST3CLUB",
      5,
      "invalid",
      85,
      25,
      "professional",
      10,
      "active",
      "USA",
      "STX",
      1000,
      5000,
      10000,
      20000
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_POSITION);
  });

  it("updates a player successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.registerPlayer(
      "OldPlayer",
      "ST3CLUB",
      5,
      "forward",
      85,
      25,
      "professional",
      10,
      "active",
      "USA",
      "STX",
      1000,
      5000,
      10000,
      20000
    );
    const result = contract.updatePlayer(0, "NewPlayer", 6, 90);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const player = contract.getPlayer(0);
    expect(player?.name).toBe("NewPlayer");
    expect(player?.contractDuration).toBe(6);
    expect(player?.performanceRating).toBe(90);
    const update = contract.state.playerUpdates.get(0);
    expect(update?.updateName).toBe("NewPlayer");
    expect(update?.updateContractDuration).toBe(6);
    expect(update?.updatePerformanceRating).toBe(90);
    expect(update?.updater).toBe("ST1TEST");
  });

  it("rejects update for non-existent player", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.updatePlayer(99, "NewPlayer", 6, 90);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("rejects update by non-registrant", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.registerPlayer(
      "TestPlayer",
      "ST3CLUB",
      5,
      "forward",
      85,
      25,
      "professional",
      10,
      "active",
      "USA",
      "STX",
      1000,
      5000,
      10000,
      20000
    );
    contract.caller = "ST3FAKE";
    const result = contract.updatePlayer(0, "NewPlayer", 6, 90);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("sets registration fee successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.setRegistrationFee(2000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.registrationFee).toBe(2000);
    contract.registerPlayer(
      "TestPlayer",
      "ST3CLUB",
      5,
      "forward",
      85,
      25,
      "professional",
      10,
      "active",
      "USA",
      "STX",
      1000,
      5000,
      10000,
      20000
    );
    expect(contract.stxTransfers).toEqual([{ amount: 2000, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects registration fee change without authority contract", () => {
    const result = contract.setRegistrationFee(2000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("returns correct player count", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.registerPlayer(
      "Player1",
      "ST3CLUB",
      5,
      "forward",
      85,
      25,
      "professional",
      10,
      "active",
      "USA",
      "STX",
      1000,
      5000,
      10000,
      20000
    );
    contract.registerPlayer(
      "Player2",
      "ST4CLUB",
      6,
      "midfielder",
      90,
      28,
      "professional",
      15,
      "active",
      "Canada",
      "USD",
      2000,
      10000,
      20000,
      40000
    );
    const result = contract.getPlayerCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });

  it("checks player existence correctly", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.registerPlayer(
      "TestPlayer",
      "ST3CLUB",
      5,
      "forward",
      85,
      25,
      "professional",
      10,
      "active",
      "USA",
      "STX",
      1000,
      5000,
      10000,
      20000
    );
    const result = contract.checkPlayerExistence("TestPlayer");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const result2 = contract.checkPlayerExistence("NonExistent");
    expect(result2.ok).toBe(true);
    expect(result2.value).toBe(false);
  });

  it("parses player parameters with Clarity types", () => {
    const name = stringUtf8CV("TestPlayer");
    const contractDuration = uintCV(5);
    const performanceRating = uintCV(85);
    expect(name.value).toBe("TestPlayer");
    expect(contractDuration.value).toEqual(BigInt(5));
    expect(performanceRating.value).toEqual(BigInt(85));
  });

  it("rejects player registration with empty name", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.registerPlayer(
      "",
      "ST3CLUB",
      5,
      "forward",
      85,
      25,
      "professional",
      10,
      "active",
      "USA",
      "STX",
      1000,
      5000,
      10000,
      20000
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_UPDATE_PARAM);
  });

  it("rejects player registration with max players exceeded", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.state.maxPlayers = 1;
    contract.registerPlayer(
      "Player1",
      "ST3CLUB",
      5,
      "forward",
      85,
      25,
      "professional",
      10,
      "active",
      "USA",
      "STX",
      1000,
      5000,
      10000,
      20000
    );
    const result = contract.registerPlayer(
      "Player2",
      "ST4CLUB",
      6,
      "midfielder",
      90,
      28,
      "professional",
      15,
      "active",
      "Canada",
      "USD",
      2000,
      10000,
      20000,
      40000
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_PLAYERS_EXCEEDED);
  });

  it("sets authority contract successfully", () => {
    const result = contract.setAuthorityContract("ST2TEST");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.authorityContract).toBe("ST2TEST");
  });

  it("rejects invalid authority contract", () => {
    const result = contract.setAuthorityContract("SP000000000000000000002Q6VF78");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });
});