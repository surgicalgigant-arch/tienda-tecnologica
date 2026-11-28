import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { SesionService } from './sesion.service';

import { Component } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
@Component({
  selector: 'app-panel',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class PanelComponent {
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);

 ngOnInit(): void {
  if (this.sesionActiva) {
    this.cargarResumen();
    this.cargarProductos();
    this.cargarPedidos();
  }
}

  readonly formulario = new FormGroup({
    correo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email]
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    })
  });
    mensaje = '';
cargando = false;


resumen: { usuarios: number; productos: number; pedidos: number } | null = null;
productos: { _id: string; nombre: string; precio: number }[] = [];
errorProductos = '';
pedidos: {
  _id: string;
  cliente: { nombre: string } | null;
  total: number;
  estado: string;
}[] = [];

errorPedidos = '';
guardandoPedido = false;
readonly formularioProducto = new FormGroup({
  nombre: new FormControl('', {
    nonNullable: true,
    validators: [Validators.required]
  }),
  precio: new FormControl<number | null>(null, {
    validators: [Validators.required, Validators.min(0)]
  })
});

guardandoProducto = false;
productoEnEdicion: string | null = null;
readonly precioEdicion = new FormControl<number | null>(null, [
  Validators.required,
  Validators.min(0)
]);

constructor(private readonly http: HttpClient) {}

ingresar(): void {
  if (this.formulario.invalid || this.cargando) {
    return;
  }

  this.cargando = true;
  this.mensaje = '';
  this.sesion.token = '';

  this.http.post<{ nombre: string; rol: string; token: string }>(
    '/api/usuarios/login',
    this.formulario.getRawValue()
  ).subscribe({
    next: (respuesta) => {
      this.cargando = false;

      if (respuesta.rol !== 'administrador') {
        this.mensaje = 'Este panel es para administradores.';
        return;
      }

      this.sesion.token = respuesta.token;
      this.formulario.controls.password.reset();
      this.mensaje = `Bienvenido, ${respuesta.nombre}`;
      void this.router.navigateByUrl('/panel');
 
    },
    error: (error) => {
      this.cargando = false;
      this.mensaje = error.status === 401
        ? 'Correo o contraseña incorrectos.'
        : 'No se pudo conectar con el servidor.';
    }

  });
}
private cargarResumen(): void {
  
  this.http.get<{ usuarios: number; productos: number; pedidos: number }>(
    '/api/admin/resumen',
    { headers: { Authorization: `Bearer ${this.sesion.token}` } }
  ).subscribe({
    next: (datos) => {
      this.resumen = datos;
    },
    error: () => {
      this.mensaje = 'Iniciaste sesión, pero no se pudo cargar el resumen.';
    }
  });
}
private cargarProductos(): void {
  this.errorProductos = '';

  this.http.get<{ _id: string; nombre: string; precio: number }[]>(
    '/api/productos'
  ).subscribe({
    next: (productos) => {
      this.productos = productos;
    },
    error: () => {
      this.errorProductos = 'No se pudo cargar el catálogo.';
    }
  });
}
crearProducto(): void {
  const { nombre, precio } = this.formularioProducto.getRawValue();

  if (
    this.formularioProducto.invalid || !nombre.trim() ||
    precio === null || !Number.isFinite(precio) || this.guardandoProducto
  ) {
    return;
  }

  this.guardandoProducto = true;
  this.errorProductos = '';

  this.http.post('/api/productos', { nombre: nombre.trim(), precio }, {
    headers: { Authorization: `Bearer ${this.sesion.token}` }
  }).subscribe({
    next: () => {
      this.guardandoProducto = false;
      this.formularioProducto.reset();
      this.cargarProductos();
      this.cargarResumen();
    },
    error: () => {
      this.guardandoProducto = false;
      
      this.errorProductos = 'No se pudo guardar el producto.';
    }

  });
}
editarPrecio(producto: { _id: string; precio: number }): void {
  this.errorProductos = '';
  this.productoEnEdicion = producto._id;
  this.precioEdicion.setValue(producto.precio);
}

guardarPrecio(): void {
  const id = this.productoEnEdicion;
  const precio = this.precioEdicion.value;

  if (!id || precio === null || !Number.isFinite(precio) ||
      this.precioEdicion.invalid || this.guardandoProducto) {
    return;
  }

  this.guardandoProducto = true;
  this.errorProductos = '';

  this.http.patch(`/api/productos/${id}`, { precio }, {
    headers: { Authorization: `Bearer ${this.sesion.token}` }
  }).subscribe({
    next: () => {
      this.guardandoProducto = false;
      this.productoEnEdicion = null;
      this.cargarProductos();
    },
    error: () => {
      this.guardandoProducto = false;
      this.errorProductos = 'No se pudo actualizar el precio.';
    }
  });
}
eliminarProducto(producto: { _id: string; nombre: string }): void {
  if (this.guardandoProducto || !confirm(`¿Eliminar "${producto.nombre}"?`)) {
    return;
  }

  this.guardandoProducto = true;
  this.errorProductos = '';

  this.http.delete(`/api/productos/${producto._id}`, {
    headers: { Authorization: `Bearer ${this.sesion.token}` }
  }).subscribe({
    next: () => {
      this.guardandoProducto = false;

      if (this.productoEnEdicion === producto._id) {
        this.productoEnEdicion = null;
      }

      this.cargarProductos();
      this.cargarResumen();
    },
    error: () => {
      this.guardandoProducto = false;
      this.errorProductos = 'No se pudo eliminar el producto.';
    }
  });
} 
private cargarPedidos(): void {
  this.errorPedidos = '';
  

  this.http.get<typeof this.pedidos>('/api/admin/pedidos', {
    headers: { Authorization: `Bearer ${this.sesion.token}` }
  }).subscribe({
    next: (pedidos) => {
      this.pedidos = pedidos;
    },
    error: () => {
      this.errorPedidos = 'No se pudo cargar la lista de pedidos.';
    }
  });
}
cambiarEstadoPedido(id: string, estado: string): void {
  if (this.guardandoPedido) {
    return;
  }

  this.guardandoPedido = true;
  this.errorPedidos = '';

  this.http.patch<{ estado: string }>(
    `/api/pedidos/${id}/estado`,
    { estado },
    { headers: { Authorization: `Bearer ${this.sesion.token}` } }
  ).subscribe({
    next: (pedidoActualizado) => {
      this.pedidos = this.pedidos.map((pedido) =>
        pedido._id === id
          ? { ...pedido, estado: pedidoActualizado.estado }
          : pedido
      );
      this.guardandoPedido = false;
    },
    error: () => {
      this.errorPedidos = 'No se pudo actualizar el estado del pedido.';
      this.guardandoPedido = false;
    }
  });
}
get sesionActiva(): boolean {
  return this.sesion.token !== '';
}

cerrarSesion(): void {
  this.sesion.token = '';
  this.resumen = null;
  this.productos = [];
  this.pedidos = [];
  this.productoEnEdicion = null;
  this.errorProductos = '';
  this.errorPedidos = '';
  this.formulario.reset();
  this.formularioProducto.reset();
  this.mensaje = 'Sesión cerrada.';
    void this.router.navigateByUrl('/login');
}
}