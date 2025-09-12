class WaterTracker {
    constructor() {
        this.video = document.getElementById('webcam');
        this.canvas = document.getElementById('canvas');
        this.ctx = this.canvas.getContext('2d');
        this.stream = null;
        this.autoAnalyzeInterval = null;
        this.chart = null;
        
        // Data tracking
        this.sessionData = {
            totalBottles: 0,
            totalPeople: 0,
            totalVolume: 0,
            events: [],
            startTime: new Date(),
            consumptionHistory: []
        };
        
        this.mockLeaderboard = this.generateMockLeaderboard();
        
        this.initializeElements();
        this.bindEvents();
        this.initializeChart();
        this.updateStatusIndicators();
    }
    
    initializeElements() {
        // Control buttons
        this.startBtn = document.getElementById('startBtn');
        this.captureBtn = document.getElementById('captureBtn');
        this.autoBtn = document.getElementById('autoBtn');
        this.stopBtn = document.getElementById('stopBtn');
        this.status = document.getElementById('status');
        
        // Stats display
        this.totalBottlesEl = document.getElementById('totalBottles');
        this.totalPeopleEl = document.getElementById('totalPeople');
        this.totalVolumeEl = document.getElementById('totalVolume');
        this.activeEventsEl = document.getElementById('activeEvents');
        this.activityFeed = document.getElementById('activityFeed');
        
        // Analysis display
        this.detectionSummary = document.getElementById('detectionSummary');
        this.confidenceBar = document.getElementById('confidenceBar');
        this.confidenceValue = document.getElementById('confidenceValue');
        this.lastUpdate = document.getElementById('lastUpdate');
        
        // Chart info
        this.peakTime = document.getElementById('peakTime');
        this.avgConsumption = document.getElementById('avgConsumption');
        
        // Status indicators
        this.cameraStatus = document.getElementById('cameraStatus');
        this.aiStatus = document.getElementById('aiStatus');
        this.dataStatus = document.getElementById('dataStatus');
        
        // Leaderboard
        this.leaderboard = document.getElementById('leaderboard');
        this.categoryBtns = document.querySelectorAll('.category-btn');
    }
    
    bindEvents() {
        this.startBtn.addEventListener('click', () => this.startCamera());
        this.captureBtn.addEventListener('click', () => this.captureAndAnalyze());
        this.autoBtn.addEventListener('click', () => this.toggleAutoAnalyze());
        this.stopBtn.addEventListener('click', () => this.stopCamera());
        
        // Leaderboard category switching
        this.categoryBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.categoryBtns.forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.updateLeaderboard(e.target.dataset.category);
            });
        });
    }
    
    initializeChart() {
        const ctx = document.getElementById('consumptionChart').getContext('2d');
        this.chart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [{
                    label: 'Water Consumption (ml)',
                    data: [],
                    borderColor: '#2196F3',
                    backgroundColor: 'rgba(33, 150, 243, 0.1)',
                    tension: 0.4,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: 'rgba(0,0,0,0.1)'
                        }
                    },
                    x: {
                        grid: {
                            display: false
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
            
            this.updateStatus('Camera active - Ready to scan');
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
            this.updateStatus('Capturing and analyzing frame...');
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
                this.updateStatus('Analysis complete');
                this.updateStatusIndicator('ai', 'active');
            } else {
                throw new Error(result.error || 'Unknown error');
            }
            
        } catch (error) {
            console.error('Error analyzing frame:', error);
            this.updateStatus(`Analysis failed: ${error.message}`);
            this.updateStatusIndicator('ai', 'error');
        }
    }
    
    processAnalysisResult(result) {
        const data = result.data;
        const timestamp = new Date(result.timestamp);
        
        // Update session statistics
        if (data.waterBottles.count > 0) {
            this.sessionData.totalBottles += data.waterBottles.count;
        }
        
        if (data.drinkingActivity.peopleCount > 0) {
            this.sessionData.totalPeople = Math.max(this.sessionData.totalPeople, data.drinkingActivity.peopleCount);
        }
        
        if (data.drinkingActivity.estimatedVolumeML > 0) {
            this.sessionData.totalVolume += data.drinkingActivity.estimatedVolumeML;
            
            // Add to consumption history for chart
            this.sessionData.consumptionHistory.push({
                time: timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
                volume: data.drinkingActivity.estimatedVolumeML,
                cumulative: this.sessionData.totalVolume
            });
            
            // Limit history to last 10 entries
            if (this.sessionData.consumptionHistory.length > 10) {
                this.sessionData.consumptionHistory.shift();
            }
        }
        
        // Create activity event
        if (data.drinkingActivity.drinkingAction || data.waterBottles.count > 0 || data.refillActivity.detected) {
            const event = {
                timestamp,
                type: this.determineEventType(data),
                description: data.summary,
                bottles: data.waterBottles.count,
                volume: data.drinkingActivity.estimatedVolumeML,
                people: data.drinkingActivity.peopleCount
            };
            
            this.sessionData.events.unshift(event);
            if (this.sessionData.events.length > 5) {
                this.sessionData.events.pop();
            }
        }
        
        // Update UI
        this.updateSessionStats();
        this.updateActivityFeed();
        this.updateAnalysisDetails(data, result.timestamp);
        this.updateChart();
        this.updateMockLeaderboard();
        
        // Update confidence display
        this.updateConfidence(data.confidence || 0);
    }
    
    determineEventType(data) {
        if (data.refillActivity.detected) return 'refill';
        if (data.drinkingActivity.drinkingAction) return 'drinking';
        if (data.waterBottles.count > 0) return 'bottles';
        return 'detection';
    }
    
    updateSessionStats() {
        this.totalBottlesEl.textContent = this.sessionData.totalBottles;
        this.totalPeopleEl.textContent = this.sessionData.totalPeople;
        this.totalVolumeEl.textContent = this.sessionData.totalVolume + 'ml';
        this.activeEventsEl.textContent = this.sessionData.events.length;
    }
    
    updateActivityFeed() {
        if (this.sessionData.events.length === 0) {
            this.activityFeed.innerHTML = '<p class="no-activity">No activity detected yet...</p>';
            return;
        }
        
        this.activityFeed.innerHTML = this.sessionData.events.map(event => `
            <div class="activity-item">
                <div class="activity-time">${event.timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                <div class="activity-desc">${event.description}</div>
                ${event.volume > 0 ? `<div class="activity-volume">${event.volume}ml</div>` : ''}
            </div>
        `).join('');
    }
    
    updateAnalysisDetails(data, timestamp) {
        this.detectionSummary.textContent = data.summary || 'No specific detections';
        this.lastUpdate.textContent = new Date(timestamp).toLocaleTimeString();
        
        // Calculate and display analytics
        const avgConsumption = this.sessionData.totalPeople > 0 ? 
            Math.round(this.sessionData.totalVolume / this.sessionData.totalPeople) : 0;
        this.avgConsumption.textContent = avgConsumption + 'ml';
        
        // Find peak time (mock for now)
        const currentHour = new Date().getHours();
        this.peakTime.textContent = `${currentHour}:00 - ${currentHour + 1}:00`;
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
        if (this.sessionData.consumptionHistory.length > 0) {
            this.chart.data.labels = this.sessionData.consumptionHistory.map(h => h.time);
            this.chart.data.datasets[0].data = this.sessionData.consumptionHistory.map(h => h.cumulative);
            this.chart.update();
        }
    }
    
    generateMockLeaderboard() {
        const names = ['Sarah M.', 'Mike R.', 'Emma K.', 'David L.', 'Lisa P.', 'John S.', 'Maria G.', 'Alex T.'];
        const consumption = names.map(name => ({
            name,
            consumption: Math.floor(Math.random() * 1000) + 500,
            refills: Math.floor(Math.random() * 5) + 1,
            consistency: Math.floor(Math.random() * 50) + 50
        }));
        
        return {
            consumption: consumption.sort((a, b) => b.consumption - a.consumption),
            eco: consumption.sort((a, b) => b.refills - a.refills),
            consistency: consumption.sort((a, b) => b.consistency - a.consistency)
        };
    }
    
    updateMockLeaderboard() {
        // Add some randomness to simulate live updates
        this.mockLeaderboard.consumption.forEach(user => {
            if (Math.random() < 0.3) {
                user.consumption += Math.floor(Math.random() * 50) + 10;
            }
        });
        
        // Re-sort
        this.mockLeaderboard.consumption.sort((a, b) => b.consumption - a.consumption);
        this.updateLeaderboard('consumption');
    }
    
    updateLeaderboard(category = 'consumption') {
        const data = this.mockLeaderboard[category];
        const valueKey = category === 'consumption' ? 'consumption' : 
                        category === 'eco' ? 'refills' : 'consistency';
        const suffix = category === 'consumption' ? 'ml' : 
                      category === 'eco' ? ' refills' : '%';
        
        this.leaderboard.innerHTML = data.slice(0, 5).map((user, index) => `
            <div class="leaderboard-item ${index < 3 ? 'top-three' : ''}">
                <div class="rank">${index + 1}</div>
                <div class="user">${user.name}</div>
                <div class="value">${user[valueKey]}${suffix}</div>
            </div>
        `).join('');
    }
    
    toggleAutoAnalyze() {
        if (this.autoAnalyzeInterval) {
            clearInterval(this.autoAnalyzeInterval);
            this.autoAnalyzeInterval = null;
            this.autoBtn.textContent = 'Auto (5s)';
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
    new WaterTracker();
});