import React, { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { ARENA_HEIGHT, ARENA_WIDTH, FightScene } from '../scenes/FightScene';
import { JarTransitionScene } from '../scenes/JarTransitionScene';

interface PhaserArenaProps {
  mode: 'fight' | 'jar';
  level: number;
}

export const PhaserArena: React.FC<PhaserArenaProps> = ({ mode, level }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      parent: containerRef.current,
      width: ARENA_WIDTH,
      height: ARENA_HEIGHT,
      backgroundColor: '#E63549',
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [FightScene, JarTransitionScene],
    };

    const game = new Phaser.Game(config);
    gameRef.current = game;

    return () => {
      game.destroy(true);
      gameRef.current = null;
    };
  }, []);

  useEffect(() => {
    const game = gameRef.current;
    if (!game) return;

    const startTargetScene = () => {
      if (mode === 'fight') {
        if (game.scene.isActive('JarTransitionScene')) {
          game.scene.stop('JarTransitionScene');
        }
        game.scene.start('FightScene', { level });
      } else {
        if (game.scene.isActive('FightScene')) {
          game.scene.stop('FightScene');
        }
        game.scene.start('JarTransitionScene', { level });
      }
    };

    if (game.isBooted) {
      startTargetScene();
    } else {
      game.events.once('ready', startTargetScene);
    }
  }, [mode, level]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full flex items-center justify-center overflow-hidden"
    />
  );
};
