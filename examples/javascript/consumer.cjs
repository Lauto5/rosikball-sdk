const {
  RosikBall,
  RosikBallLeagueClient,
  RosikBallPlayerClient,
  RosikBallHttpError,
} = require("rosikball-sdk");

async function main() {
  if (process.argv.includes("--check")) {
    for (const value of [RosikBall, RosikBallLeagueClient, RosikBallPlayerClient, RosikBallHttpError]) {
      if (typeof value !== "function") throw new Error("The package exports are incomplete.");
    }
    console.log("CJS consumer: package exports OK");
    return;
  }

  const bot = new RosikBall();
  try {
    const room = await bot.createRoom({ roomName: "API Parity Test", maxPlayers: 10 });
    console.log("Room:", room.link);
    console.log("Running:", await room.isGameRunning());
    room.on("playerJoin", (player) => console.log(`${player.name} joined`));
    console.log("Players:", await room.getPlayers());
  } finally {
    await bot.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
