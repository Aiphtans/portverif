let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  raw += chunk;
});

process.stdin.on('end', () => {
  try {
    const event = JSON.parse(raw || '{}');
    const args = event?.toolCall?.args ?? {};
    const cmd = String(args.CommandLine ?? args.command ?? '').trim();

    const hardDenyPatterns = [
      /\bgit\s+push\b.*(--force|-f)\b/i,
      /\bgit\s+reset\s+--hard\b/i,
      /\bfirebase\s+firestore:delete\b/i,
      /\brm\s+-rf\s+[\/~]/i,
    ];

    for (const pattern of hardDenyPatterns) {
      if (pattern.test(cmd)) {
        process.stdout.write(
          JSON.stringify({
            decision: 'deny',
            reason: `Commande bloquee par portverif-command-guard : ${cmd}`,
          }),
        );
        return;
      }
    }

    const forceAskPatterns = [
      /\bfirebase\s+deploy\b/i,
      /\bset-custom-claims\.ts\b/i,
    ];

    for (const pattern of forceAskPatterns) {
      if (pattern.test(cmd)) {
        process.stdout.write(
          JSON.stringify({
            decision: 'force_ask',
            reason: 'Action sensible (production ou privileges admin) : validation humaine obligatoire.',
          }),
        );
        return;
      }
    }

    process.stdout.write(JSON.stringify({}));
  } catch (err) {
    process.stdout.write(
      JSON.stringify({
        decision: 'force_ask',
        reason: `Erreur d'analyse du hook de securite : ${err instanceof Error ? err.message : String(err)}`,
      }),
    );
  }
});
