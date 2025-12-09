

console.log("script.js loaded");

//  this is a helper to call backend JSON endpoints
// portion allows for a URL to be accepted to run and returns parsed json and has a error statement if something went wrong 
async function fetchJSON(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}
//this grabs the current item count in the cart from backend and then brings it to the display screen
//
async function loadCartCount() {
  try {
    const data = await fetchJSON("/B_getcartcount");
    const el = document.getElementById("cart-count");
    if (el) el.textContent = data.count ?? 0;
  } catch (err) {
    console.error("Failed to load cart count", err);
  }
}

function setYear() {
  const y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();
}

// this is going to initialize and then render the entire products page. Fetching the proudct list and then creating the final image on the page


async function loadProductsPage() {
  const container = document.getElementById("products-container");
  if (!container) {
    //this only happens if the product doesnt have a container to fetch
    console.log("No products-container found, skipping products page init");
    return;
  }

  console.log("Loading products page...");

  try {
    //grabs the product from backend 
    const data = await fetchJSON("/B_getproducts");
    const { products } = data;
    //this clears everything
    container.innerHTML = "";

    products.forEach((p) => {
      const card = document.createElement("div");
      card.className = "product-card";

      card.innerHTML = `
        <img src="${p.B_img}" alt="${p.B_name}" class="product-image" />
        <h3 class="product-name">${p.B_name}</h3>
        <p class="product-desc">${p.B_desc}</p>
        <p class="product-price">$${p.B_price.toFixed(2)}</p>
        <button class="add-to-cart-btn" data-id="${p.id}">Add to Cart</button>
      `;

      container.appendChild(card);
    });
    
    container.addEventListener("click", async (e) => {
      const btn = e.target.closest(".add-to-cart-btn");
      if (!btn) return;
      const id = Number(btn.dataset.id);
      try {
        //this  sends a request to add one of the selected product to the cart 
        await fetchJSON("/B_addtocart", {
          method: "POST",
          body: JSON.stringify({ id, quantity: 1 }),
        });
        //this resets the # in the cart count
        await loadCartCount();
        btn.textContent = "Added!";
        setTimeout(() => (btn.textContent = "Add to Cart"), 800);
      } catch (err) {
        console.error("Add to cart failed", err);
        alert("Could not add to cart.");
      }
    });
  } catch (err) {
    console.error("Failed to load products", err);
    container.innerHTML = "<p>Failed to load products.</p>";
  }
}

// CART PAGE 
// accepting the array of items by their quantity and product attributes 
//updates cart items with their subtotal 
function renderCartItems(items, taxRate) {
  const container = document.getElementById("cart-items");
  const subtotalEl = document.getElementById("subtotal");
  const taxEl = document.getElementById("tax");
  const totalEl = document.getElementById("total");

  if (!container) return;
  /// this prints out the message that the cart is empty and the total is 0 
  if (!items.length) {
    container.innerHTML = "<p>Your cart is empty.</p>";
    if (subtotalEl) subtotalEl.textContent = "0.00";
    if (taxEl) taxEl.textContent = "0.00";
    if (totalEl) totalEl.textContent = "0.00";
    return;
  }

  let subtotal = 0;
  container.innerHTML = "";
  //this creates a seperate row for one item in the cart page
  items.forEach(({ product, quantity }) => {
    if (!product) return;
    const itemTotal = product.B_price * quantity;
    subtotal += itemTotal;

    const row = document.createElement("div");
    row.className = "cart-item";

    row.innerHTML = `
      <div class="cart-item-info">
        <img src="${product.B_img}" alt="${product.B_name}" class="cart-item-image" />
        <div>
          <h3>${product.B_name}</h3>
          <p>$${product.B_price.toFixed(2)}</p>
        </div>
      </div>
      <div class="cart-item-actions">
        <input type="number" min="1" value="${quantity}" data-id="${product.id}" class="cart-qty" />
        <span class="cart-item-total">$${itemTotal.toFixed(2)}</span>
        <button class="remove-item-btn" data-id="${product.id}">Remove</button>
      </div>
    `;

    container.appendChild(row);
  });
  // the tax is calculated then is added to make the total 
  const tax = subtotal * (taxRate ?? 0.08);
  const total = subtotal + tax;

  if (subtotalEl) subtotalEl.textContent = subtotal.toFixed(2);
  if (taxEl) taxEl.textContent = tax.toFixed(2);
  if (totalEl) totalEl.textContent = total.toFixed(2);
}
// this handles the cart page 
// checks for cart-items  and fetches from B/_getcartitems
//this overall setup is layered out from setting the quantity handling,removes the item from handling and then goes into checkout 
async function loadCartPage() {
  const itemsContainer = document.getElementById("cart-items");
  if (!itemsContainer) return;

  console.log("Loading cart page...");

  try {
    //initalizes the fetching of cart 
    const data = await fetchJSON("/B_getcartitems");
    renderCartItems(data.items || [], data.taxRate);

    itemsContainer.addEventListener("change", async (e) => {
      const input = e.target.closest(".cart-qty");
      if (!input) return;
      const id = Number(input.dataset.id);
      const quantity = Number(input.value);
      try {
        //updates the # of quantity in the backend yk
        await fetchJSON("/B_updateQuantity", {
          method: "PUT",
          body: JSON.stringify({ id, quantity }),
        });
        //this reupdates the cart to reflect the new total 
        const updated = await fetchJSON("/B_getcartitems");
        renderCartItems(updated.items || [], updated.taxRate);
        await loadCartCount();
      } catch (err) {
        console.error("Update quantity failed", err);
      }
    });
      // this handles the remove button from the cart 
    itemsContainer.addEventListener("click", async (e) => {
      const btn = e.target.closest(".remove-item-btn");
      if (!btn) return;
      const id = Number(btn.dataset.id);
      try {
        //this is a deleting method 
        await fetchJSON("/B_removefromcart", {
          method: "DELETE",
          body: JSON.stringify({ id }),
        });
        const updated = await fetchJSON("/B_getcartitems");
        renderCartItems(updated.items || [], updated.taxRate);
        await loadCartCount();
      } catch (err) {
        console.error("Remove failed", err);
      }
    });

    const checkoutBtn = document.getElementById("checkout-btn");
    if (checkoutBtn) {
      checkoutBtn.addEventListener("click", () => {
        window.location.href = "/checkout";
      });
    }
  } catch (err) {
    console.error("Failed to load cart", err);
    itemsContainer.innerHTML = "<p>Failed to load cart.</p>";
  }
}

// the start of the checkout page
//has the order and the selected items and then user inputs their informatoin and finalizes the purchasse

async function loadCheckoutPage() {
  const form = document.getElementById("checkout-form");
  if (!form) return;

  console.log("Loading checkout page...");

  try {
    const data = await fetchJSON("/B_getcartitems");
    renderCartItems(data.items || [], data.taxRate);
  } catch (err) {
    console.error("Failed to load checkout summary", err);
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const formData = new FormData(form);
    const customerInfo = {
      name: formData.get("name"),
      email: formData.get("email"),
      address: formData.get("address"),
    };

    try {
      await fetchJSON("/B_checkout", {
        method: "POST",
        body: JSON.stringify({ customerInfo }),
      });
      window.location.href = "/confirmation";
    } catch (err) {
      //prints out error message if checkout isnt happening 
      console.error("Checkout failed", err);
      alert("Checkout failed. Please try again.");
    }
  });
}

//THE MAIN INITIALIZATION 
// this will load the cart count on top right 
//will then intitialize  product page/cart page/ checkout page

document.addEventListener("DOMContentLoaded", () => {
  console.log("DOMContentLoaded – initializing page");
  setYear();
  loadCartCount();
  //product page logic gets set up if the page has the products container 
  if (document.getElementById("products-container")) {
    loadProductsPage();
  }
  //only runs the cart page logic if cart items container is in it 
  if (document.getElementById("cart-items")) {
    loadCartPage();
  }
  //same deal fro the checkout-form page
  if (document.getElementById("checkout-form")) {
    loadCheckoutPage();
  }
});
