export const examples = [
  { id: 'arithmetic', name: 'First program', source: `int main() {
  // Start with two integers.
  int a = 5;
  int b = 3;

  // Send the sum to the console.
  int sum = a + b;
  print(sum);
  return sum;
}` },
  { id: 'precedence', name: 'Operator precedence', source: `int main() {
  int value = 2 + 3 * 4;
  int grouped = (2 + 3) * 4;
  print(value);
  return grouped;
}` },
  { id: 'conditional', name: 'Conditional branch', source: `int main() {
  int temperature = 22;
  int fan;
  if (temperature >= 20) {
    fan = 1;
  } else {
    fan = 0;
  }
  print(fan);
  return fan;
}` },
  { id: 'loop', name: 'While loop', source: `int main() {
  int i = 1;
  int total = 0;
  while (i <= 5) {
    total = total + i;
    i = i + 1;
  }
  print(total);
  return total;
}` },
  { id: 'scope', name: 'Nested scopes', source: `int main() {
  int value = 4;
  {
    int value = 9;
    print(value);
  }
  print(value);
  return value;
}` },
  { id: 'syntax', name: 'Syntax error', source: `int main() {
  int x = ;
  return x;
}` },
  { id: 'semantic', name: 'Semantic error', source: `int main() {
  int pending;
  return pending;
}` },
  { id: 'division', name: 'Division by zero', source: `int main() {
  int divisor = 0;
  return 8 / divisor;
}` },
  { id: 'limit', name: 'Infinite-loop protection', source: `int main() {
  int i = 0;
  while (1) {
    i = i + 1;
  }
  return i;
}` },
] as const
