
const API = 'https://dummyjson.com/products';

const productsList = document.getElementById('productsList');
const statusElement = document.getElementById('status');
const loadMoreButton = document.getElementById('loadMoreButton');

const searchForm = document.getElementById('searchForm');
const searchInput = document.getElementById('searchInput');
const categoryFilter = document.getElementById('categoryFilter');
const sortSelect = document.getElementById('sortSelect');
const favoritesOnly = document.getElementById('favoritesOnly');
const resetButton = document.getElementById('resetButton');

const addProductForm = document.getElementById('addProductForm');
const addButton = document.getElementById('addButton');
const addStatus = document.getElementById('addStatus');

const modalOverlay = document.getElementById('modalOverlay');
const modalContent = document.getElementById('modalContent');
const closeModalButton = document.getElementById('closeModal');

const productCategory = document.getElementById('productCategory');



let products = [];
let favorites = JSON.parse(localStorage.getItem('favorites')) || [];
let localProducts = JSON.parse(localStorage.getItem('localProducts')) || [];

let categories = [];
let skip = 0;
const limit = 10;

let currentMode = 'all';
let searchTimer = null;
let isLoading = false;



async function request(url, options = {}) {
    const response = await fetch(url, options);

    if (!response.ok) {
        throw new Error(`Ошибка сервера: ${response.status}`);
    }

    return response.json();
}




async function loadCategories() {
    try {
        categories = await request(`${API}/category-list`);

        categories.forEach(category => {
            const option1 = document.createElement('option');
            option1.value = category;
            option1.textContent = category;
            categoryFilter.append(option1);

            const option2 = document.createElement('option');
            option2.value = category;
            option2.textContent = category;
            productCategory.append(option2);
        });

    } catch (error) {
        showError(error.message);
    }
}



async function loadProducts(reset = false) {
    if (isLoading) return;

    isLoading = true;
    loadMoreButton.disabled = true;

    if (reset) {
        skip = 0;
        products = [];
        productsList.replaceChildren();
    }

    statusElement.textContent = 'Загрузка...';

    try {
        const data = await request(
            `${API}?limit=${limit}&skip=${skip}`
        );

        products = reset
            ? data.products
            : [...products, ...data.products];

        skip += data.products.length;

        statusElement.textContent = '';

        renderProducts();

        loadMoreButton.style.display =
            skip >= data.total ? 'none' : 'block';

    } catch (error) {
        statusElement.textContent = error.message;

        const retryButton = document.createElement('button');
        retryButton.textContent = 'Повторить';

        retryButton.addEventListener('click', () => {
            loadProducts(reset);
        });

        statusElement.append(retryButton);

    } finally {
        isLoading = false;
        loadMoreButton.disabled = false;
    }
}




async function searchProducts(query) {
    currentMode = 'search';

    products = [];
    productsList.replaceChildren();

    statusElement.textContent = 'Загрузка...';

    loadMoreButton.style.display = 'none';

    try {
        const data = await request(
            `${API}/search?q=${encodeURIComponent(query)}`
        );

        products = data.products;

        statusElement.textContent = '';

        renderProducts();

    } catch (error) {
        showError(error.message);
    }
}



async function filterByCategory(category) {
    currentMode = 'category';

    products = [];
    productsList.replaceChildren();

    statusElement.textContent = 'Загрузка...';

    loadMoreButton.style.display = 'none';

    try {
        const data = await request(
            `${API}/category/${encodeURIComponent(category)}`
        );

        products = data.products;

        statusElement.textContent = '';

        renderProducts();

    } catch (error) {
        showError(error.message);
    }
}




function renderProducts() {
    productsList.replaceChildren();

    let displayedProducts = [...products];



    if (favoritesOnly.checked) {
        displayedProducts = favorites;
    }



    const sortValue = sortSelect.value;

    if (sortValue) {
        const [field, direction] = sortValue.split('-');

        displayedProducts.sort((a, b) => {
            return direction === 'asc'
                ? a[field] - b[field]
                : b[field] - a[field];
        });
    }

    if (displayedProducts.length === 0) {
        statusElement.textContent = 'Ничего не найдено';
        return;
    }

    statusElement.textContent = '';

    displayedProducts.forEach(product => {
        const card = createProductCard(product);
        productsList.append(card);
    });
}



function createProductCard(product) {
    const card = document.createElement('article');
    card.className = 'product-card';
    card.dataset.id = product.id;

    if (product.thumbnail) {
        const image = document.createElement('img');
        image.src = product.thumbnail;
        image.alt = product.title || 'Товар';
        image.onerror = () => image.remove();
        card.append(image);
    }

    const title = document.createElement('h3');
    title.textContent = product.title;

    const category = document.createElement('p');
    category.textContent = `Категория: ${product.category}`;

    const price = document.createElement('p');
    price.textContent = `Цена: $${product.price}`;

    const rating = document.createElement('p');
    rating.textContent = `Рейтинг: ${product.rating ?? '—'}`;

    const favoriteButton = document.createElement('button');
    favoriteButton.className = 'favorite-button';
    favoriteButton.dataset.action = 'favorite';

    favoriteButton.textContent = isFavorite(product.id)
        ? '♥ В избранном'
        : '♡ В избранное';

    card.append(
        title,
        category,
        price,
        rating,
        favoriteButton
    );

    return card;
}



function saveFavorites() {
    localStorage.setItem('favorites', JSON.stringify(favorites));
}

function saveLocalProducts() {
    localStorage.setItem(
        'localProducts',
        JSON.stringify(localProducts)
    );
}

function isFavorite(id) {
    return favorites.some(product => product.id === id);
}

function toggleFavorite(product) {
    if (isFavorite(product.id)) {
        favorites = favorites.filter(
            item => item.id !== product.id
        );
    } else {
        favorites.push(product);
    }

    saveFavorites();
    renderProducts();
}


productsList.addEventListener('click', async (event) => {
    const card = event.target.closest('.product-card');

    if (!card) return;

    const id = Number(card.dataset.id);

    const favoriteButton = event.target.closest(
        '[data-action="favorite"]'
    );

    if (favoriteButton) {
        const product = products.find(item => item.id === id)
            || favorites.find(item => item.id === id)
            || localProducts.find(item => item.id === id);

        if (product) {
            toggleFavorite(product);
        }

        return;
    }

    openModal(id);
});



async function openModal(id) {
    modalOverlay.classList.add('active');

    modalContent.textContent = 'Загрузка...';

    try {
  

        let product = localProducts.find(
            item => item.id === id
        );

        if (!product) {
            product = await request(`${API}/${id}`);
        }

        modalContent.replaceChildren();

        const title = document.createElement('h2');
        title.textContent = product.title;

        const description = document.createElement('p');
        description.textContent =
            `Описание: ${product.description || '—'}`;

        const brand = document.createElement('p');
        brand.textContent = `Бренд: ${product.brand || '—'}`;

        const stock = document.createElement('p');
        stock.textContent = `Остаток: ${product.stock ?? '—'}`;

        const price = document.createElement('p');
        price.textContent = `Цена: $${product.price}`;

        const rating = document.createElement('p');
        rating.textContent =
            `Рейтинг: ${product.rating ?? '—'}`;

        if (product.thumbnail) {
            const image = document.createElement('img');
            image.src = product.thumbnail;
            image.alt = product.title;
            image.onerror = () => image.remove();
            modalContent.append(image);
        }

        modalContent.append(
            title,
            description,
            brand,
            stock,
            price,
            rating
        );

    } catch (error) {
        modalContent.textContent =
            `Не удалось загрузить товар: ${error.message}`;
    }
}

function closeModal() {
    modalOverlay.classList.remove('active');
}

closeModalButton.addEventListener('click', closeModal);

modalOverlay.addEventListener('click', (event) => {
    if (event.target === modalOverlay) {
        closeModal();
    }
});

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        closeModal();
    }
});



searchForm.addEventListener('submit', (event) => {
    event.preventDefault();

    const query = searchInput.value.trim();

    categoryFilter.value = '';
    favoritesOnly.checked = false;

    if (query) {
        searchProducts(query);
    } else {
        currentMode = 'all';
        loadProducts(true);
    }
});




searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);

    searchTimer = setTimeout(() => {
        const query = searchInput.value.trim();

        categoryFilter.value = '';
        favoritesOnly.checked = false;

        if (query) {
            searchProducts(query);
        } else {
            currentMode = 'all';
            loadProducts(true);
        }
    }, 400);
});




categoryFilter.addEventListener('change', () => {
    const category = categoryFilter.value;

    searchInput.value = '';
    favoritesOnly.checked = false;

    if (category) {
        filterByCategory(category);
    } else {
        currentMode = 'all';
        loadProducts(true);
    }
});



sortSelect.addEventListener('change', renderProducts);



favoritesOnly.addEventListener('change', renderProducts);



resetButton.addEventListener('click', () => {
    searchInput.value = '';
    categoryFilter.value = '';
    sortSelect.value = '';
    favoritesOnly.checked = false;

    currentMode = 'all';

    loadProducts(true);
});



loadMoreButton.addEventListener('click', () => {
    loadProducts(false);
});



function validateForm(title, price, category, description) {
    let valid = true;

    document.querySelectorAll('.error').forEach(element => {
        element.textContent = '';
    });

    if (title.trim().length < 3) {
        document.getElementById('titleError').textContent =
            'Название должно содержать минимум 3 символа';

        valid = false;
    }

    if (!Number.isFinite(price) || price <= 0) {
        document.getElementById('priceError').textContent =
            'Цена должна быть больше 0';

        valid = false;
    }

    if (!category) {
        document.getElementById('categoryError').textContent =
            'Выберите категорию';

        valid = false;
    }

    if (description.trim().length < 10) {
        document.getElementById('descriptionError').textContent =
            'Описание должно содержать минимум 10 символов';

        valid = false;
    }

    return valid;
}


addProductForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const title = document.getElementById('productTitle').value;
    const price = Number(
        document.getElementById('productPrice').value
    );

    const category = productCategory.value;

    const description = document.getElementById(
        'productDescription'
    ).value;

    const valid = validateForm(
        title,
        price,
        category,
        description
    );

    if (!valid) return;

    addButton.disabled = true;
    addStatus.textContent = 'Добавление товара...';

    try {
        const response = await fetch(`${API}/add`, {
            method: 'POST',

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify({
                title: title.trim(),
                price,
                category,
                description
            })
        });

        if (response.status !== 201) {
            throw new Error(
                `Ошибка добавления: ${response.status}`
            );
        }

        const data = await response.json();



        const newProduct = {
            ...data,
            id: Date.now() + Math.floor(Math.random() * 1000),
            title: title.trim(),
            price,
            category,
            description,
            rating: null,
            thumbnail: '',
            stock: null,
            brand: ''
        };

        localProducts.unshift(newProduct);
        saveLocalProducts();

        products.unshift(newProduct);

        currentMode = 'all';
        searchInput.value = '';
        categoryFilter.value = '';
        favoritesOnly.checked = false;

        renderProducts();

        addProductForm.reset();

        addStatus.textContent = 'Товар успешно добавлен!';

    } catch (error) {
        addStatus.textContent = error.message;

    } finally {
        addButton.disabled = false;
    }
});




function showError(message) {
    statusElement.textContent = message;
}



async function init() {


    products = [...localProducts];

    // Загружаем категории и первые товары

    await Promise.all([
        loadCategories(),
        loadProducts(true)
    ]);
}

init();
