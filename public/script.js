class ProductAnalyzer {
    constructor() {
        this.video = document.getElementById('webcam');
        this.canvas = document.getElementById('canvas');
        this.ctx = this.canvas.getContext('2d');
        this.stream = null;
        this.autoAnalyzeInterval = null;
        this.chart = null;
        
        // Data tracking
        this.sessionData = {
            totalProducts: 0,
            totalWaterFootprint: 0,
            analysisCount: 0,
            detectedProducts: [],
            startTime: new Date(),
            footprintHistory: [],
            productStats: {}
        };
        
        this.waterFootprintDatabase = {
            // Same data as server-side database for display purposes
            'beef': 15415, 'pork': 5988, 'chicken': 4325, 'lamb': 10412,
            'avocado': 1981, 'apple': 822, 'banana': 790, 'orange': 560,
            'almond': 16095, 'walnut': 9280, 'cashew': 14218,
            'tomato': 214, 'potato': 287, 'carrot': 131, 'broccoli': 548,
            'rice': 2497, 'wheat': 1827, 'corn': 1222, 'beans': 5053
        };
        
        this.impactRanking = this.generateImpactRanking();
        
        this.initializeElements();
        this.bindEvents();
        this.initializeChart();
        this.updateStatusIndicators();
        this.updateImpactRanking('highest');
    }
    
    initializeElements() {
        // Control buttons
        this.startBtn = document.getElementById('startBtn');
        this.captureBtn = document.getElementById('captureBtn');
        this.autoBtn = document.getElementById('autoBtn');
        this.stopBtn = document.getElementById('stopBtn');
        this.status = document.getElementById('status');
        
        // Stats display
        this.totalProductsEl = document.getElementById('totalProducts');
        this.totalWaterFootprintEl = document.getElementById('totalWaterFootprint');
        this.avgWaterPerKgEl = document.getElementById('avgWaterPerKg');
        this.analysisCountEl = document.getElementById('analysisCount');
        this.productsList = document.getElementById('productsList');
        
        // Analysis display
        this.detectionSummary = document.getElementById('detectionSummary');
        this.confidenceBar = document.getElementById('confidenceBar');
        this.confidenceValue = document.getElementById('confidenceValue');
        this.lastUpdate = document.getElementById('lastUpdate');
        this.waterFootprintDetails = document.getElementById('waterFootprintDetails');
        
        // Chart info
        this.highestImpact = document.getElementById('highestImpact');
        this.mostScanned = document.getElementById('mostScanned');
        
        // Status indicators
        this.cameraStatus = document.getElementById('cameraStatus');
        this.aiStatus = document.getElementById('aiStatus');
        this.dataStatus = document.getElementById('dataStatus');
        
        // Impact ranking
        this.impactRankingEl = document.getElementById('impactRanking');
        this.categoryBtns = document.querySelectorAll('.category-btn');
    }
    
    bindEvents() {
        this.startBtn.addEventListener('click', () => this.startCamera());
        this.captureBtn.addEventListener('click', () => this.captureAndAnalyze());
        this.autoBtn.addEventListener('click', () => this.toggleAutoAnalyze());
        this.stopBtn.addEventListener('click', () => this.stopCamera());
        
        // Impact ranking category switching
        this.categoryBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.categoryBtns.forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.updateImpactRanking(e.target.dataset.category);
            });
        });
    }
    
    initializeChart() {
        const ctx = document.getElementById('footprintChart').getContext('2d');
        this.chart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['No data yet'],
                datasets: [{
                    label: 'Water Footprint (L)',
                    data: [1],
                    backgroundColor: [
                        '#FF6384',
                        '#36A2EB',
                        '#FFCE56',
                        '#4BC0C0',
                        '#9966FF',
                        '#FF9F40',
                        '#FF6384',
                        '#36A2EB'
                    ],
                    borderWidth: 2,
                    borderColor: '#fff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 15,
                            boxWidth: 12
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const label = context.label || '';
                                const value = context.parsed || 0;
                                return `${label}: ${value.toLocaleString()}L`;
                            }
                        }
                    }
                }
            }
        });
    }
    
    async startCamera() {
        try {
            this.updateStatus('Requesting camera access...');
            this.updateStatusIndicator('camera', 'loading');
            
            const constraints = {
                video: {
                    width: { ideal: 640 },
                    height: { ideal: 480 },
                    facingMode: 'user'
                }
            };
            
            this.stream = await navigator.mediaDevices.getUserMedia(constraints);
            this.video.srcObject = this.stream;
            
            this.video.addEventListener('loadedmetadata', () => {
                this.canvas.width = this.video.videoWidth;
                this.canvas.height = this.video.videoHeight;
            });
            
            this.updateStatus('Camera active - Ready to analyze products');
            this.updateButtonStates(true);
            this.updateStatusIndicator('camera', 'active');
            this.updateStatusIndicator('data', 'active');
            
        } catch (error) {
            console.error('Error accessing camera:', error);
            this.updateStatus(`Camera access failed: ${error.message}`);
            this.updateStatusIndicator('camera', 'error');
        }
    }
    
    stopCamera() {
        if (this.stream) {
            this.stream.getTracks().forEach(track => track.stop());
            this.stream = null;
            this.video.srcObject = null;
        }
        
        if (this.autoAnalyzeInterval) {
            clearInterval(this.autoAnalyzeInterval);
            this.autoAnalyzeInterval = null;
        }
        
        this.updateStatus('Camera stopped');
        this.updateButtonStates(false);
        this.updateStatusIndicators();
    }
    
    captureFrame() {
        if (!this.video.videoWidth || !this.video.videoHeight) {
            throw new Error('Video not ready');
        }
        
        this.ctx.drawImage(this.video, 0, 0, this.canvas.width, this.canvas.height);
        return this.canvas.toDataURL('image/jpeg', 0.8);
    }
    
    async captureAndAnalyze() {
        try {
            this.updateStatus('Capturing and analyzing products...');
            this.updateStatusIndicator('ai', 'loading');
            
            const imageData = this.captureFrame();
            
            const response = await fetch('/analyze-frame', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ image: imageData })
            });
            
            const result = await response.json();
            
            if (result.success) {
                this.processAnalysisResult(result);
                this.updateStatus('Product analysis complete');
                this.updateStatusIndicator('ai', 'active');
            } else {
                throw new Error(result.error || 'Unknown error');
            }
            
        } catch (error) {
            console.error('Error analyzing products:', error);
            this.updateStatus(`Analysis failed: ${error.message}`);
            this.updateStatusIndicator('ai', 'error');
        }
    }
    
    processAnalysisResult(result) {
        const data = result.data;
        const timestamp = new Date(result.timestamp);
        
        // Update session statistics
        this.sessionData.analysisCount++;
        
        if (data.products && data.products.length > 0) {
            // Add detected products to session data
            data.products.forEach(product => {
                this.sessionData.detectedProducts.unshift({
                    ...product,
                    timestamp,
                    waterFootprint: data.waterFootprint.calculations.find(calc => 
                        calc.product === product.name
                    )
                });
                
                // Update product statistics
                const productKey = product.name.toLowerCase();
                if (!this.sessionData.productStats[productKey]) {
                    this.sessionData.productStats[productKey] = {
                        name: product.name,
                        count: 0,
                        totalWater: 0,
                        totalQuantity: 0
                    };
                }
                this.sessionData.productStats[productKey].count++;
                this.sessionData.productStats[productKey].totalQuantity += product.estimatedQuantity;
            });
            
            // Limit recent products to last 10
            if (this.sessionData.detectedProducts.length > 10) {
                this.sessionData.detectedProducts = this.sessionData.detectedProducts.slice(0, 10);
            }
            
            // Update totals
            this.sessionData.totalProducts = Object.keys(this.sessionData.productStats).length;
            this.sessionData.totalWaterFootprint += data.waterFootprint.totalWaterConsumption;
            
            // Add to footprint history for chart
            this.sessionData.footprintHistory.push({
                time: timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
                products: data.products.map(p => ({
                    name: p.name,
                    water: data.waterFootprint.calculations.find(calc => calc.product === p.name)?.totalWater || 0
                }))
            });
        }
        
        // Update UI
        this.updateSessionStats();
        this.updateProductsList();
        this.updateAnalysisDetails(data, result.timestamp);
        this.updateChart();
        this.updateInsights();
        
        // Update confidence display
        this.updateConfidence(data.overallConfidence || 0);
    }
    
    updateSessionStats() {
        this.totalProductsEl.textContent = this.sessionData.totalProducts;
        this.totalWaterFootprintEl.textContent = Math.round(this.sessionData.totalWaterFootprint).toLocaleString() + 'L';
        
        // Calculate average water per kg
        const totalQuantity = Object.values(this.sessionData.productStats)
            .reduce((sum, stat) => sum + stat.totalQuantity, 0);
        const avgWaterPerKg = totalQuantity > 0 ? 
            Math.round(this.sessionData.totalWaterFootprint / totalQuantity) : 0;
        this.avgWaterPerKgEl.textContent = avgWaterPerKg.toLocaleString() + 'L';
        
        this.analysisCountEl.textContent = this.sessionData.analysisCount;
    }
    
    updateProductsList() {
        if (this.sessionData.detectedProducts.length === 0) {
            this.productsList.innerHTML = '<p class="no-activity">No products detected yet...</p>';
            return;
        }
        
        this.productsList.innerHTML = this.sessionData.detectedProducts.slice(0, 5).map(product => `
            <div class="activity-item">
                <div class="activity-time">${product.timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                <div class="activity-desc">
                    <strong>${product.name}</strong> (${(product.estimatedQuantity * 1000).toFixed(0)}g)
                    <br><small>${product.category} • ${product.confidence}% confidence</small>
                </div>
                <div class="activity-volume">
                    ${product.waterFootprint ? Math.round(product.waterFootprint.totalWater).toLocaleString() + 'L' : '-'}
                </div>
            </div>
        `).join('');
    }
    
    updateAnalysisDetails(data, timestamp) {
        this.detectionSummary.textContent = data.summary || 'No specific detections';
        this.lastUpdate.textContent = new Date(timestamp).toLocaleTimeString();
        
        // Update water footprint calculations display
        if (data.waterFootprint && data.waterFootprint.calculations.length > 0) {
            this.waterFootprintDetails.innerHTML = data.waterFootprint.calculations.map(calc => `
                <div class="calculation-item">
                    <div class="calc-product">${calc.product}</div>
                    <div class="calc-details">
                        ${(calc.quantity * 1000).toFixed(0)}g × ${calc.waterPerKg.toLocaleString()}L/kg = 
                        <strong>${Math.round(calc.totalWater).toLocaleString()}L</strong>
                    </div>
                </div>
            `).join('');
        } else {
            this.waterFootprintDetails.innerHTML = '<p class="placeholder">No calculations available yet...</p>';
        }
    }
    
    updateConfidence(confidence) {
        const percentage = Math.max(0, Math.min(100, confidence));
        this.confidenceBar.style.width = percentage + '%';
        this.confidenceValue.textContent = Math.round(percentage) + '%';
        
        // Color coding
        if (percentage >= 80) {
            this.confidenceBar.style.backgroundColor = '#4CAF50';
        } else if (percentage >= 60) {
            this.confidenceBar.style.backgroundColor = '#FF9800';
        } else {
            this.confidenceBar.style.backgroundColor = '#f44336';
        }
    }
    
    updateChart() {
        // Update chart with product water footprint data
        const productData = Object.entries(this.sessionData.productStats);
        
        if (productData.length > 0) {
            // Calculate total water for each product
            const chartData = productData.map(([key, stats]) => {
                const productName = stats.name;
                const waterPerKg = this.getWaterFootprintForProduct(productName);
                return {
                    name: productName,
                    water: Math.round(waterPerKg * stats.totalQuantity)
                };
            }).filter(item => item.water > 0);

            if (chartData.length > 0) {
                this.chart.data.labels = chartData.map(item => item.name);
                this.chart.data.datasets[0].data = chartData.map(item => item.water);
                this.chart.data.datasets[0].backgroundColor = this.chart.data.datasets[0].backgroundColor.slice(0, chartData.length);
                this.chart.update();
            }
        }
    }
    
    getWaterFootprintForProduct(productName) {
        const name = productName.toLowerCase();
        for (const [key, value] of Object.entries(this.waterFootprintDatabase)) {
            if (name.includes(key) || key.includes(name)) {
                return value;
            }
        }
        return 1000; // Default fallback
    }
    
    generateImpactRanking() {
        // Convert water footprint database to ranking data
        const products = Object.entries(this.waterFootprintDatabase).map(([name, water]) => ({
            name: name.charAt(0).toUpperCase() + name.slice(1),
            water: water,
            count: 0
        }));
        
        return {
            highest: products.sort((a, b) => b.water - a.water),
            common: products.sort((a, b) => b.count - a.count),
            efficient: products.sort((a, b) => a.water - b.water)
        };
    }
    
    updateInsights() {
        // Find highest impact product detected
        const productEntries = Object.entries(this.sessionData.productStats);
        if (productEntries.length > 0) {
            const highestImpactProduct = productEntries.reduce((max, [key, stats]) => {
                const waterPerKg = this.getWaterFootprintForProduct(stats.name);
                const totalWater = waterPerKg * stats.totalQuantity;
                return totalWater > max.water ? { name: stats.name, water: totalWater } : max;
            }, { name: 'None', water: 0 });
            
            this.highestImpact.textContent = highestImpactProduct.name;
            
            // Find most scanned product
            const mostScannedProduct = productEntries.reduce((max, [key, stats]) => 
                stats.count > max.count ? stats : max
            );
            
            this.mostScanned.textContent = mostScannedProduct.name;
        } else {
            this.highestImpact.textContent = '-';
            this.mostScanned.textContent = '-';
        }
    }
    
    updateImpactRanking(category = 'highest') {
        // Update impact ranking based on detected products for 'common' category
        if (category === 'common') {
            const productEntries = Object.entries(this.sessionData.productStats);
            if (productEntries.length > 0) {
                const commonData = productEntries
                    .map(([key, stats]) => ({
                        name: stats.name,
                        count: stats.count,
                        water: this.getWaterFootprintForProduct(stats.name)
                    }))
                    .sort((a, b) => b.count - a.count)
                    .slice(0, 5);
                
                this.impactRankingEl.innerHTML = commonData.map((item, index) => `
                    <div class="impact-item ${index < 3 ? 'top-three' : ''}">
                        <div class="rank">${index + 1}</div>
                        <div class="product">${item.name}</div>
                        <div class="value">${item.count} scans</div>
                    </div>
                `).join('');
                return;
            }
        }
        
        // Use static data for 'highest' and 'efficient' categories
        const data = this.impactRanking[category];
        const suffix = category === 'highest' ? 'L/kg' : 
                      category === 'efficient' ? 'L/kg' : ' scans';
        
        this.impactRankingEl.innerHTML = data.slice(0, 5).map((item, index) => `
            <div class="impact-item ${index < 3 ? 'top-three' : ''}">
                <div class="rank">${index + 1}</div>
                <div class="product">${item.name}</div>
                <div class="value">${item.water.toLocaleString()}${suffix}</div>
            </div>
        `).join('');
    }
    
    toggleAutoAnalyze() {
        if (this.autoAnalyzeInterval) {
            clearInterval(this.autoAnalyzeInterval);
            this.autoAnalyzeInterval = null;
            this.autoBtn.textContent = 'Auto Scan (5s)';
            this.autoBtn.classList.remove('active');
        } else {
            this.autoAnalyzeInterval = setInterval(() => {
                this.captureAndAnalyze();
            }, 5000);
            this.autoBtn.textContent = 'Stop Auto';
            this.autoBtn.classList.add('active');
            this.captureAndAnalyze();
        }
    }
    
    updateStatus(message) {
        this.status.textContent = message;
    }
    
    updateStatusIndicator(type, status) {
        const indicator = this[type + 'Status'];
        if (!indicator) return;
        
        indicator.className = 'dot';
        switch (status) {
            case 'active':
                indicator.classList.add('active');
                break;
            case 'loading':
                indicator.classList.add('loading');
                break;
            case 'error':
                indicator.classList.add('error');
                break;
            default:
                indicator.classList.add('inactive');
        }
    }
    
    updateStatusIndicators() {
        this.updateStatusIndicator('camera', 'inactive');
        this.updateStatusIndicator('ai', 'inactive');
        this.updateStatusIndicator('data', 'inactive');
    }
    
    updateButtonStates(cameraActive) {
        this.startBtn.disabled = cameraActive;
        this.captureBtn.disabled = !cameraActive;
        this.autoBtn.disabled = !cameraActive;
        this.stopBtn.disabled = !cameraActive;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new ProductAnalyzer();
});