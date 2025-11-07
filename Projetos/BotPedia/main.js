document.getElementById('searchButton').addEventListener('click', async () => {
    const query = document.getElementById('searchInput').value;
    if (!query) {
        alert("Por favor, digite algo para pesquisar.");
        return;
    }

    const wikipediaContentDiv = document.getElementById('wikipediaContent');
    const summaryContentDiv = document.getElementById('summaryContent');
    wikipediaContentDiv.innerHTML = '<p>Buscando na Wikipedia...</p>';
    summaryContentDiv.innerHTML = '<p>Gerando resumo com IA...</p>';

    try {
        const response = await fetch('http://127.0.0.1:5000/search_wikipedia', { // Endereço do seu backend Flask
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ query: query })
        });

        const data = await response.json();

        if (response.ok) {
            wikipediaContentDiv.innerHTML = `<h3><a href="${data.url}" target="_blank">${data.title}</a></h3><p>${data.content.substring(0, 1000)}...</p>`; // Exibe os primeiros 1000 caracteres
            summaryContentDiv.innerHTML = `<p>${data.summary}</p>`;
        } else {
            wikipediaContentDiv.innerHTML = `<p>Erro: ${data.error}</p>`;
            summaryContentDiv.innerHTML = '';
        }

    } catch (error) {
        console.error('Erro ao conectar ao servidor:', error);
        wikipediaContentDiv.innerHTML = '<p>Ocorreu um erro ao conectar com o servidor. Por favor, tente novamente.</p>';
        summaryContentDiv.innerHTML = '';
    }
});