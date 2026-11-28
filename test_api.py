import urllib.request
import json

base_url = 'http://localhost:3000'

try:
    # 1. Categories
    res = urllib.request.urlopen(f'{base_url}/api/categories')
    cats = json.loads(res.read().decode())
    print(f'1. Categorias OK: {len(cats.get("categories", []))} carregadas')

    # 2. Products
    res = urllib.request.urlopen(f'{base_url}/api/products')
    prods = json.loads(res.read().decode())
    print(f'2. Produtos OK: {len(prods.get("products", []))} carregados')

    # 3. Server Stats
    res = urllib.request.urlopen(f'{base_url}/api/server/stats')
    stats = json.loads(res.read().decode())
    print(f'3. Server Stats OK: Online={stats.get("server", {}).get("online")}, Players={stats.get("server", {}).get("clients")}')

    # 4. Pix Generation with CPF 10658119265
    payload = {
        'customer': {
            'nickname': 'CariocaPlayer',
            'fivemId': '10',
            'discord': 'carioca#0001',
            'email': 'jogador@gmail.com'
        },
        'items': [
            {
                'productId': prods['products'][0]['id'],
                'name': prods['products'][0]['name'],
                'pricePix': prods['products'][0]['pricePix'],
                'quantity': 1
            }
        ]
    }
    req = urllib.request.Request(
        f'{base_url}/api/pix/create',
        data=json.dumps(payload).encode('utf-8'),
        headers={'Content-Type': 'application/json'}
    )
    res = urllib.request.urlopen(req)
    pix_data = json.loads(res.read().decode())
    print('4. Pix Gerado com Sucesso!')
    print('   - ID Pedido:', pix_data.get('orderId'))
    print('   - Valor Total:', pix_data.get('total'))
    print('   - Pix Copia e Cola:', pix_data.get('pixCode'))
    print('   - QR Code Data URL gerado?:', bool(pix_data.get('qrCodeUrl')))

    # 5. Simulate Payment
    order_id = pix_data.get('orderId')
    req2 = urllib.request.Request(
        f'{base_url}/api/pix/simulate-pay/{order_id}',
        data=b'{}',
        headers={'Content-Type': 'application/json'}
    )
    res2 = urllib.request.urlopen(req2)
    sim_data = json.loads(res2.read().decode())
    print('5. Simulação de Pagamento Pix OK:', sim_data.get('message'))

    # 6. Admin Login
    admin_payload = {'username': 'admin', 'password': 'realidade2026'}
    req3 = urllib.request.Request(
        f'{base_url}/api/admin/login',
        data=json.dumps(admin_payload).encode('utf-8'),
        headers={'Content-Type': 'application/json'}
    )
    res3 = urllib.request.urlopen(req3)
    admin_data = json.loads(res3.read().decode())
    print('6. Login do Dono OK! Token recebido:', bool(admin_data.get('token')))

    # 7. Check Admin Orders
    req4 = urllib.request.Request(f'{base_url}/api/admin/orders')
    res4 = urllib.request.urlopen(req4)
    orders_data = json.loads(res4.read().decode())
    print(f'7. Painel de Pedidos do Dono OK: {len(orders_data.get("orders", []))} pedidos listados')

except Exception as e:
    print('Erro durante o teste:', e)
