import {
  RosikBall,
  RosikBallLeagueClient,
  RosikBallPlayerClient,
  RosikBallHttpError,
} from "rosikball-sdk";

if (process.argv.includes("--check")) {
  for (const value of [RosikBall, RosikBallLeagueClient, RosikBallPlayerClient, RosikBallHttpError]) {
    if (typeof value !== "function") throw new Error("The package exports are incomplete.");
  }
  console.log("ESM consumer: package exports OK");
} else {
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
