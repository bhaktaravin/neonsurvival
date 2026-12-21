import './style.css'
import { Game } from './game/Game.ts'



const canvas = document.querySelector<HTMLCanvasElement>("#game");


if(!canvas){
  throw new Error("Game Canvas not found.");
}

const game = new Game(canvas);
game.start();








