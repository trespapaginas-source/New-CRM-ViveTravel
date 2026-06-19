import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/utils/supabase/middleware';

export async function middleware(request: NextRequest) {
  const { supabaseResponse, user, supabase } = await updateSession(request);

  const path = request.nextUrl.pathname;

  // 1. Definir rutas públicas y protegidas
  const isPublicPath = path === '/';
  const isProtectedPath = 
    path.startsWith('/dashboard') ||
    path.startsWith('/comercial') ||
    path.startsWith('/proveedores') ||
    path.startsWith('/caja') ||
    path.startsWith('/cierre-mes') ||
    path.startsWith('/asistente-ia');

  // 2. Redirección si no está autenticado
  if (isProtectedPath && !user) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  // 3. Control de acceso basado en roles para usuarios autenticados
  if (isProtectedPath && user) {
    // Consultar el rol del usuario en la tabla profiles
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (error || !profile) {
      // Si no hay perfil en la base de datos pública, redirigir al login
      return NextResponse.redirect(new URL('/', request.url));
    }

    const role = profile.role;

    // Directiva de Seguridad: Validar accesos prohibidos por Rol
    if (role === 'asesor') {
      // Las asesoras comerciales tienen prohibido entrar a caja, opex, bóveda, proveedores y cierre de mes
      if (
        path.startsWith('/proveedores') ||
        path.startsWith('/caja') ||
        path.startsWith('/cierre-mes')
      ) {
        return NextResponse.redirect(new URL('/forbidden', request.url));
      }
    }

    if (role === 'socio_mayoritario') {
      // El socio mayoritario (Luis) tiene prohibido acceder a la configuración del cierre de mes (freno de mano)
      if (path.startsWith('/cierre-mes')) {
        return NextResponse.redirect(new URL('/forbidden', request.url));
      }
    }
  }

  // Si ya está autenticado e intenta ir a la página de login, redirigir al dashboard
  if (isPublicPath && user) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return supabaseResponse;
}

// Configurar en qué rutas se ejecutará el middleware
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (images, etc.)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
