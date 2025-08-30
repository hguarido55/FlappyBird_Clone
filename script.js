// Flappy Bird básico con HTML5 Canvas y JavaScript plano
// - Pájaro: rectángulo que cae por gravedad y salta con la barra espaciadora
// - Tuberías: se generan a la derecha con un hueco aleatorio y se mueven a la izquierda
// - Colisiones: reinicia el juego al chocar
// - Puntuación: +1 por cada par de tuberías superado

(function () {
  // Referencias al canvas y contexto 2D
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  // Tamaño del canvas (fijo para simplicidad)
  const W = canvas.width; // 400
  const H = canvas.height; // 600

  // Parámetros del pájaro
  const bird = {
    x: 80,
    y: H / 2,
    w: 32,
    h: 24,
    vy: 0,
  };
  const gravity = 0.25; // gravedad por frame (más lento)
  const jump = -6.5;   // impulso al saltar (más suave)

  // Parámetros de tuberías
  const pipes = []; // cada elemento: { x, gapY, gapH, w, passed }
  const pipeWidth = 60;
  const pipeGapMin = 120;  // hueco mínimo
  const pipeGapMax = 180;  // hueco máximo
  const pipeSpeed = 2.2;   // velocidad hacia la izquierda
  const spawnInterval = 1400; // ms entre spawns
  let lastSpawn = 0; // timestamp del último spawn

  // Puntuación y estado
  let score = 0;
  let gameOver = false;
  let started = false; // el juego empieza al primer salto

  // Tiempo para el bucle de juego
  let lastTime = 0;

  // Utilidad: número aleatorio entero en [min, max]
  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  // Reinicia el juego a su estado inicial
  function resetGame() {
    bird.y = H / 2;
    bird.vy = 0;
    pipes.length = 0;
    score = 0;
    gameOver = false;
    started = false;
    lastSpawn = 0;
    lastTime = 0;
  }

  // Genera un nuevo par de tuberías con hueco aleatorio
  function spawnPipe() {
    const gapH = randInt(pipeGapMin, pipeGapMax);
    const margin = 40; // margen superior e inferior para el hueco
    const gapY = randInt(margin, H - margin - gapH);
    pipes.push({ x: W + pipeWidth, gapY, gapH, w: pipeWidth, passed: false });
  }

  // Lógica de entrada: saltar con espacio o clic/touch
  function flap() {
    if (!started) started = true;
    if (gameOver) return; // en game over no se salta
    bird.vy = jump;
  }

  window.addEventListener('keydown', (e) => {
    // Si el juego terminó, cualquier tecla reinicia a la pantalla inicial
    if (gameOver) {
      e.preventDefault();
      resetGame();
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      flap();
    }
  });

  // Click o toque en el canvas también hace saltar
  canvas.addEventListener('pointerdown', flap);

  // Dibuja el pájaro (rectángulo simple)
  function drawBird() {
    ctx.fillStyle = '#ffcc00';
    ctx.fillRect(bird.x, bird.y, bird.w, bird.h);
    // Pico (detalle simple)
    ctx.fillStyle = '#ff9900';
    ctx.fillRect(bird.x + bird.w - 6, bird.y + bird.h / 3, 6, bird.h / 3);
  }

  // Dibuja las tuberías
  function drawPipes() {
    ctx.fillStyle = '#2ecc71';
    pipes.forEach((p) => {
      // Tubo superior
      ctx.fillRect(p.x, 0, p.w, p.gapY);
      // Tubo inferior
      const bottomY = p.gapY + p.gapH;
      ctx.fillRect(p.x, bottomY, p.w, H - bottomY);
    });
  }

  // Dibuja el suelo (decorativo) y la puntuación
  function drawHUD() {
    // Césped simple
    ctx.fillStyle = '#3cb371';
    ctx.fillRect(0, H - 24, W, 24);

    // Puntuación
    ctx.fillStyle = '#064';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`Puntos: ${score}`, 10, 10);

    if (gameOver) {
      // Overlay de Game Over
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 40px system-ui, sans-serif';
      ctx.fillText('¡Has perdido!', W / 2, H / 2 - 24);

      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillText('Pulsa cualquier tecla para volver al inicio', W / 2, H / 2 + 18);
    } else if (!started) {
      ctx.fillStyle = '#024';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Pulsa ESPACIO o haz clic para empezar', W / 2, H / 2);
    }
  }

  // Actualiza la física del pájaro
  function updateBird() {
    bird.vy += gravity;
    bird.y += bird.vy;

    // Límite superior
    if (bird.y < 0) {
      bird.y = 0;
      bird.vy = 0;
    }

    // Límite inferior (suelo)
    if (bird.y + bird.h > H) {
      bird.y = H - bird.h;
      triggerGameOver();
    }
  }

  // Actualiza tuberías: mover, puntuar, limpiar
  function updatePipes(deltaMs) {
    // Spawning basado en tiempo transcurrido
    lastSpawn += deltaMs;
    if (lastSpawn >= spawnInterval) {
      spawnPipe();
      lastSpawn = 0;
    }

    // Mover tuberías
    for (let i = 0; i < pipes.length; i++) {
      const p = pipes[i];
      p.x -= pipeSpeed;

      // Sumar puntuación cuando el pájaro supera el centro del tubo
      const pipeCenter = p.x + p.w / 2;
      if (!p.passed && pipeCenter < bird.x) {
        p.passed = true;
        score += 1;
      }
    }

    // Eliminar tuberías fuera de pantalla
    while (pipes.length && pipes[0].x + pipes[0].w < 0) {
      pipes.shift();
    }
  }

  // Detección de colisiones rectangulares
  function checkCollisions() {
    // Caja del pájaro
    const bx = bird.x;
    const by = bird.y;
    const bw = bird.w;
    const bh = bird.h;

    for (const p of pipes) {
      // Rectángulos de tuberías
      const topRect = { x: p.x, y: 0, w: p.w, h: p.gapY };
      const bottomRect = {
        x: p.x,
        y: p.gapY + p.gapH,
        w: p.w,
        h: H - (p.gapY + p.gapH),
      };

      if (rectsOverlap(bx, by, bw, bh, topRect.x, topRect.y, topRect.w, topRect.h) ||
          rectsOverlap(bx, by, bw, bh, bottomRect.x, bottomRect.y, bottomRect.w, bottomRect.h)) {
        triggerGameOver();
        return;
      }
    }
  }

  function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  function triggerGameOver() {
    if (gameOver) return;
    gameOver = true; // no reiniciar automáticamente; mostrar overlay y esperar entrada
  }

  // Bucle principal del juego
  function loop(ts) {
    // Delta de tiempo en ms desde el frame anterior
    const deltaMs = lastTime ? ts - lastTime : 16.7;
    lastTime = ts;

    // Lógica
    if (started && !gameOver) {
      updateBird();
      updatePipes(deltaMs);
      checkCollisions();
    }

    // Dibujo
    ctx.clearRect(0, 0, W, H);
    drawPipes();
    drawBird();
    drawHUD();

    requestAnimationFrame(loop);
  }

  // Inicializa y arranca el bucle
  resetGame();
  requestAnimationFrame(loop);
})();
