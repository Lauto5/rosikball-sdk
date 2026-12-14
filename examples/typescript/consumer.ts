import {
  RosikBall,
  RosikBallLeagueClient,
  RosikBallPlayerClient,
  type Room,
  type Player,
} from "rosikball-sdk";

async function run(): Promise<void> {
  if (process.argv.includes("--check")) {
    const exports = [RosikBall, RosikBallLeagueClient, RosikBallPlayerClient];
    if (exports.some((value) => typeof value !== "function")) {
      throw new Error("The package exports are incomplete.");
    }
    console.log("TypeScript consumer: package exports OK");
    return;
  }

  const bot = new RosikBall();
  let room: Room | undefined;
  try {
    room = await bot.createRoom({ roomName: "API Parity Test", maxPlayers: 10 });
    console.log("Room:", room.link);
    console.log("Running:", await room.isGameRunning());

    room.on("playerJoin", (player: Player) => console.log(`${player.name} joined`));
    const players: Player[] = await room.getPlayers();
    console.log("Players:", players);
  } finally {
    await bot.close();
  }
}

void run().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
