export function labelStride(trackWidth,labelWidth){
  return [1,2,4,8].find(step=>step*trackWidth/8>=Math.ceil(labelWidth)+9)??8;
}

export function fitLabels(container){
  const labels=[...container.children];
  function layout(){
    for(const label of labels)label.hidden=false;
    const widest=Math.max(...labels.map(label=>label.getBoundingClientRect().width));
    const stride=labelStride(container.clientWidth,widest);
    labels.forEach((label,index)=>label.hidden=index%stride!==0);
  }
  new ResizeObserver(layout).observe(container);
  document.fonts.ready.then(layout);
  layout();
}
