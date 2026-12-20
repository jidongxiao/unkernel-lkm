typedef unsigned int uint32_t;

extern uint32_t a_add(uint32_t value);

volatile uint32_t b_counter = 10;

uint32_t b_add(uint32_t value)
{
    b_counter++;
    return a_add(value + 1);
}

uint32_t b_get_counter(void)
{
    return b_counter;
}
