const FORMATO_CORREO = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;

export interface DestinatariosCorreo {
  to: string[];
  cc: string[];
  /** Valores que venían de la base de datos o de la configuración y no son un correo válido. */
  descartados: string[];
}

/**
 * Normaliza (trim + minúsculas), descarta lo que no es un correo, quita duplicados
 * y saca de CC lo que ya está en To. Un correo inválido en la base de datos ya no
 * tumba el envío completo: se descarta y se reporta.
 */
export function armarDestinatarios(
  to: ReadonlyArray<string | null | undefined>,
  cc: ReadonlyArray<string | null | undefined> = [],
): DestinatariosCorreo {
  const descartados: string[] = [];
  const limpiar = (lista: ReadonlyArray<string | null | undefined>) => {
    const salida = new Set<string>();
    for (const valor of lista) {
      if (valor == null) continue;
      const correo = valor.trim().toLowerCase();
      if (!correo) continue;
      if (FORMATO_CORREO.test(correo)) {
        salida.add(correo);
      } else {
        descartados.push(valor);
      }
    }
    return salida;
  };

  const toSet = limpiar(to);
  const ccSet = limpiar(cc);
  for (const correo of toSet) ccSet.delete(correo);

  return { to: [...toSet], cc: [...ccSet], descartados };
}

export interface EnvioCorreo {
  to: string[];
  cc: string[];
  headers?: Record<string, string>;
}

/**
 * Con `redirigirA` vacío devuelve los destinatarios tal cual. Si no, el correo va solo a
 * `redirigirA` (sin CC) y los destinatarios reales quedan en los headers X-Redirigido-To
 * y X-Redirigido-Cc para revisarlos. Lo usa el modo desarrollo (MAIL_REDIRIGIR_A).
 */
export function aplicarRedireccion(
  destinatarios: { to: readonly string[]; cc: readonly string[] },
  redirigirA: readonly string[],
): EnvioCorreo {
  if (redirigirA.length === 0) return { to: [...destinatarios.to], cc: [...destinatarios.cc] };
  const headers: Record<string, string> = { 'X-Redirigido-To': destinatarios.to.join(', ') };
  if (destinatarios.cc.length > 0) headers['X-Redirigido-Cc'] = destinatarios.cc.join(', ');
  return { to: [...redirigirA], cc: [], headers };
}
