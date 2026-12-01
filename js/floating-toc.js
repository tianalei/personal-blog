document.addEventListener('DOMContentLoaded', function() {
    const floatingToc = document.getElementById('floating-toc');
    const toggleBtn = document.getElementById('toc-toggle');
    const toolbar = floatingToc?.querySelector('.toc-toolbar');
    
    if (!floatingToc || !toggleBtn) return;

    // Initialize TOC state
    let isVisible = true;
    let isDragging = false;
    let dragOffset = { x: 0, y: 0 };
    let hasBeenMoved = false;

    // Initialize position - always snap to right edge
    function initializePosition() {
        // Calculate right-snapped position (vertically centered)
        const padding = 10;
        const defaultX = window.innerWidth - floatingToc.offsetWidth - padding;
        const defaultY = Math.max(padding, (window.innerHeight - floatingToc.offsetHeight) / 2);
        
        return { x: defaultX, y: defaultY };
    }

    // Load saved state from localStorage
    const savedState = localStorage.getItem('floating-toc-state');
    let initialPosition = initializePosition();
    
    if (savedState) {
        try {
            const state = JSON.parse(savedState);
            isVisible = state.visible;
            if (state.position && state.position.x !== undefined && state.position.y !== undefined) {
                // Validate saved position is within current viewport
                const maxX = window.innerWidth - floatingToc.offsetWidth;
                const maxY = window.innerHeight - floatingToc.offsetHeight;
                
                if (state.position.x >= 0 && state.position.x <= maxX && 
                    state.position.y >= 0 && state.position.y <= maxY) {
                    initialPosition = state.position;
                    hasBeenMoved = true;
                }
            }
        } catch (e) {
            console.warn('Failed to parse floating TOC state:', e);
            localStorage.removeItem('floating-toc-state');
        }
    }

    // Apply initial position
    floatingToc.style.transform = `translate3d(${initialPosition.x}px, ${initialPosition.y}px, 0px)`;
    floatingToc.setAttribute('data-visible', isVisible.toString());
    
    // Make TOC visible after positioning
    requestAnimationFrame(() => {
        floatingToc.classList.add('initialized');
    });

    // Toggle functionality
    toggleBtn.addEventListener('click', function() {
        isVisible = !isVisible;
        floatingToc.setAttribute('data-visible', isVisible.toString());
        saveState();
    });

    // Drag functionality - 同时支持鼠标和触摸
    toolbar.addEventListener('mousedown', initDrag);
    toolbar.addEventListener('touchstart', initDrag);

    function initDrag(e) {
        if (e.target === toggleBtn || e.target.closest('.toc-toggle-btn')) return;
        
        isDragging = true;
        hasBeenMoved = true;
        
        const rect = floatingToc.getBoundingClientRect();
        
        // 统一处理鼠标和触摸事件
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        
        dragOffset.x = clientX - rect.left;
        dragOffset.y = clientY - rect.top;
        
        floatingToc.style.cursor = 'grabbing';
        toolbar.style.cursor = 'grabbing';
        
        // 同时添加鼠标和触摸事件监听器
        document.addEventListener('mousemove', drag);
        document.addEventListener('mouseup', stopDrag);
        document.addEventListener('touchmove', drag);
        document.addEventListener('touchend', stopDrag);
        
        e.preventDefault();
    }

    function drag(e) {
        if (!isDragging) return;
        
        // 统一处理鼠标和触摸事件
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        
        const newX = clientX - dragOffset.x;
        const newY = clientY - dragOffset.y;
        
        // Keep within viewport bounds
        const padding = 10;
        const maxX = window.innerWidth - floatingToc.offsetWidth - padding;
        const maxY = window.innerHeight - floatingToc.offsetHeight - padding;
        
        const constrainedX = Math.max(padding, Math.min(newX, maxX));
        const constrainedY = Math.max(padding, Math.min(newY, maxY));
        
        floatingToc.style.transform = `translate3d(${constrainedX}px, ${constrainedY}px, 0px)`;
    }

    function stopDrag() {
        if (!isDragging) return;
        
        isDragging = false;
        floatingToc.style.cursor = '';
        toolbar.style.cursor = 'move';
        
        // 移除所有事件监听器
        document.removeEventListener('mousemove', drag);
        document.removeEventListener('mouseup', stopDrag);
        document.removeEventListener('touchmove', drag);
        document.removeEventListener('touchend', stopDrag);
        
        saveState();
    }

    // Active link highlighting
    function highlightActiveLink() {
        if (!isVisible) return;
        
        const headings = document.querySelectorAll('h1[id], h2[id], h3[id], h4[id], h5[id], h6[id]');
        const tocLinks = floatingToc.querySelectorAll('.toc-link');
        
        if (headings.length === 0 || tocLinks.length === 0) return;
        
        const scrollPosition = window.scrollY + 100;
        let currentHeading = null;
        
        // Find current heading
        for (let i = headings.length - 1; i >= 0; i--) {
            const heading = headings[i];
            if (heading.offsetTop <= scrollPosition) {
                currentHeading = heading;
                break;
            }
        }
        
        // Remove all active classes
        tocLinks.forEach(link => {
            link.classList.remove('active', 'active-parent');
        });
        
        // Add active classes
        if (currentHeading) {
            // Try to find the link by href attribute, handling potential encoding issues
            let activeLink = floatingToc.querySelector(`a[href="#${CSS.escape(currentHeading.id)}"]`);
            
            // If not found, try URL encoding/decoding variations
            if (!activeLink) {
                const encodedId = encodeURIComponent(currentHeading.id);
                activeLink = floatingToc.querySelector(`a[href="#${CSS.escape(encodedId)}"]`);
            }
            
            // If still not found, try to match by comparing decoded/encoded versions
            if (!activeLink) {
                const allLinks = floatingToc.querySelectorAll('.toc-link');
                for (const link of allLinks) {
                    const href = link.getAttribute('href');
                    if (href && href.startsWith('#')) {
                        const linkId = href.substring(1);
                        try {
                            // Try various matching strategies
                            if (decodeURIComponent(linkId) === currentHeading.id || 
                                linkId === encodeURIComponent(currentHeading.id) ||
                                linkId === currentHeading.id ||
                                decodeURIComponent(currentHeading.id) === linkId) {
                                activeLink = link;
                                break;
                            }
                        } catch (e) {
                            // Ignore decoding errors and try direct comparison
                            if (linkId === currentHeading.id) {
                                activeLink = link;
                                break;
                            }
                        }
                    }
                }
            }
            
            if (activeLink) {
                const currentLevel = parseInt(currentHeading.tagName.substring(1));
                activeLink.classList.add('active');
                
                // Find parent headings
                const allHeadings = Array.from(headings);
                const currentIndex = allHeadings.indexOf(currentHeading);
                
                const parentChain = [];
                let expectedParentLevel = currentLevel - 1;
                
                for (let i = currentIndex - 1; i >= 0 && expectedParentLevel >= 1; i--) {
                    const heading = allHeadings[i];
                    const headingLevel = parseInt(heading.tagName.substring(1));
                    
                    if (headingLevel === expectedParentLevel) {
                        parentChain.unshift(heading);
                        expectedParentLevel--;
                    } else if (headingLevel < expectedParentLevel) {
                        break;
                    }
                }
                
                // Mark parent headings with the same flexible matching
                parentChain.forEach(parentHeading => {
                    let parentLink = floatingToc.querySelector(`a[href="#${CSS.escape(parentHeading.id)}"]`);
                    
                    if (!parentLink) {
                        const encodedParentId = encodeURIComponent(parentHeading.id);
                        parentLink = floatingToc.querySelector(`a[href="#${CSS.escape(encodedParentId)}"]`);
                    }
                    
                    if (!parentLink) {
                        const allLinks = floatingToc.querySelectorAll('.toc-link');
                        for (const link of allLinks) {
                            const href = link.getAttribute('href');
                            if (href && href.startsWith('#')) {
                                const linkId = href.substring(1);
                                try {
                                    if (decodeURIComponent(linkId) === parentHeading.id || 
                                        linkId === encodeURIComponent(parentHeading.id) ||
                                        linkId === parentHeading.id ||
                                        decodeURIComponent(parentHeading.id) === linkId) {
                                        parentLink = link;
                                        break;
                                    }
                                } catch (e) {
                                    if (linkId === parentHeading.id) {
                                        parentLink = link;
                                        break;
                                    }
                                }
                            }
                        }
                    }
                    
                    if (parentLink) {
                        parentLink.classList.add('active-parent');
                    }
                });
                
                // Auto-scroll TOC to show active item
                const tocContent = floatingToc.querySelector('.toc-content-wrapper');
                if (tocContent) {
                    const linkRect = activeLink.getBoundingClientRect();
                    const tocRect = tocContent.getBoundingClientRect();
                    
                    if (linkRect.top < tocRect.top || linkRect.bottom > tocRect.bottom) {
                        activeLink.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                }
            }
        }
    }

    // Smooth scrolling for TOC links
    floatingToc.addEventListener('click', function(e) {
        if (e.target.classList.contains('toc-link')) {
            e.preventDefault();
            const targetId = e.target.getAttribute('href').substring(1);
            
            // Try multiple methods to find the target element
            let targetElement = document.getElementById(targetId);
            
            // If not found, try decoding the ID
            if (!targetElement) {
                try {
                    const decodedId = decodeURIComponent(targetId);
                    targetElement = document.getElementById(decodedId);
                } catch (e) {
                    // Ignore decoding errors
                }
            }
            
            // If still not found, try encoding the ID
            if (!targetElement) {
                try {
                    const encodedId = encodeURIComponent(targetId);
                    targetElement = document.getElementById(encodedId);
                } catch (e) {
                    // Ignore encoding errors
                }
            }
            
            if (targetElement) {
                targetElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
            } else {
                console.warn('Could not find target element for ID:', targetId);
            }
        }
    });

    // Scroll events
    let scrollTimeout;
    window.addEventListener('scroll', function() {
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(highlightActiveLink, 10);
    });

    // Initial highlight
    highlightActiveLink();

    // Save state
    function saveState() {
        const transform = floatingToc.style.transform;
        let position = null;
        
        if (transform) {
            const match = transform.match(/translate3d\(([^,]+),\s*([^,]+),/);
            if (match) {
                position = {
                    x: parseFloat(match[1]),
                    y: parseFloat(match[2])
                };
            }
        }
        
        localStorage.setItem('floating-toc-state', JSON.stringify({
            visible: isVisible,
            position: position
        }));
    }

    // Utility functions
    window.resetFloatingToc = function() {
        localStorage.removeItem('floating-toc-state');
        hasBeenMoved = false;
        isVisible = true;
        const resetPosition = initializePosition();
        floatingToc.style.transform = `translate3d(${resetPosition.x}px, ${resetPosition.y}px, 0px)`;
        floatingToc.setAttribute('data-visible', 'true');
        console.log('Floating TOC reset and snapped to right edge');
    };

    window.snapTocToRight = function() {
        const snapPosition = initializePosition();
        floatingToc.style.transform = `translate3d(${snapPosition.x}px, ${snapPosition.y}px, 0px)`;
        saveState();
        console.log('Floating TOC snapped to right edge');
    };

    // Debug function for Chinese heading IDs
    window.debugTocIds = function() {
        console.log('=== TOC ID Debug Info ===');
        
        const headings = document.querySelectorAll('h1[id], h2[id], h3[id], h4[id], h5[id], h6[id]');
        const tocLinks = floatingToc.querySelectorAll('.toc-link');
        
        console.log('Headings found:', headings.length);
        console.log('TOC links found:', tocLinks.length);
        
        console.log('\n--- Page Headings ---');
        headings.forEach((heading, index) => {
            console.log(`${index + 1}. ${heading.tagName}: "${heading.textContent.trim()}" -> ID: "${heading.id}"`);
        });
        
        console.log('\n--- TOC Links ---');
        tocLinks.forEach((link, index) => {
            const href = link.getAttribute('href');
            const text = link.textContent.trim();
            console.log(`${index + 1}. "${text}" -> HREF: "${href}"`);
        });
        
        console.log('\n--- Matching Analysis ---');
        headings.forEach((heading) => {
            const matchingLink = floatingToc.querySelector(`a[href="#${CSS.escape(heading.id)}"]`);
            console.log(`Heading "${heading.textContent.trim()}" (ID: ${heading.id}) -> Match: ${matchingLink ? 'YES' : 'NO'}`);
        });
        
        console.log('=== End Debug Info ===');
    };

    // SIMPLIFIED Window resize - always snap to right if not manually moved far left
    let resizeTimeout;
    window.addEventListener('resize', function() {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => {
            const newRightPosition = initializePosition();
            
            if (!hasBeenMoved) {
                // Never moved - always snap to right
                floatingToc.style.transform = `translate3d(${newRightPosition.x}px, ${newRightPosition.y}px, 0px)`;
                saveState();
            } else {
                // Has been moved - check current position
                const currentTransform = floatingToc.style.transform;
                if (currentTransform) {
                    const match = currentTransform.match(/translate3d\(([^,]+),\s*([^,]+),/);
                    if (match) {
                        const currentX = parseFloat(match[1]);
                        const currentY = parseFloat(match[2]);
                        
                        // Simple rule: if TOC is in right half of screen, snap to right
                        // Otherwise, just keep it within bounds
                        const screenMiddle = window.innerWidth / 2;
                        
                        if (currentX > screenMiddle) {
                            // In right half - snap to right edge
                            const constrainedY = Math.max(10, Math.min(currentY, window.innerHeight - floatingToc.offsetHeight - 10));
                            floatingToc.style.transform = `translate3d(${newRightPosition.x}px, ${constrainedY}px, 0px)`;
                        } else {
                            // In left half - keep current position but ensure within bounds
                            const maxX = window.innerWidth - floatingToc.offsetWidth - 10;
                            const maxY = window.innerHeight - floatingToc.offsetHeight - 10;
                            const newX = Math.max(10, Math.min(currentX, maxX));
                            const newY = Math.max(10, Math.min(currentY, maxY));
                            floatingToc.style.transform = `translate3d(${newX}px, ${newY}px, 0px)`;
                        }
                        saveState();
                    }
                }
            }
        }, 150);
    });
}); 